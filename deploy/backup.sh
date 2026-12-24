#!/usr/bin/env bash
# Backup database yang sedang dipakai aplikasi (DB_NAME di deploy/.env).
#   ./backup.sh       simpan ke backups/, hapus yang lebih dari 14 hari
#   ./backup.sh uji   pulihkan backup terbaru ke database sementara, lalu bandingkan jumlah barisnya
set -euo pipefail
umask 077
cd "$(dirname "$0")"

name="$(sed -n 's/^DB_NAME=//p' .env | tail -n 1 | tr -d "\"'[:space:]")"
name="${name:-shafwah}"
if [[ ! "$name" =~ ^[a-z][a-z0-9_]*$ ]]; then
  echo "DB_NAME tidak valid: $name" >&2
  exit 2
fi
db() { docker compose exec -T db "$@"; }

rows() {
  db psql -U shafwah -d "$1" -v ON_ERROR_STOP=1 -tA -F ' ' <<'SQL'
SELECT format('SELECT %L AS tabel, count(*) FROM %I.%I', tablename, schemaname, tablename)
FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename \gexec
SQL
}

case "${1:-simpan}" in
  simpan)
    mkdir -p backups
    file="backups/$name-$(date +%F-%H%M).dump"
    trap 'rm -f "$file.tmp"' EXIT
    db pg_dump -Fc -U shafwah "$name" >"$file.tmp"
    # Backup yang terpotong tidak boleh menggantikan yang baik atau ikut dihitung sebagai berhasil.
    db pg_restore --list <"$file.tmp" >/dev/null
    mv "$file.tmp" "$file"
    find backups -maxdepth 1 -name "$name-*.dump" -mtime +14 -delete
    echo "Tersimpan: deploy/$file ($(du -h "$file" | cut -f1))"
    ;;
  uji)
    file="$(find backups -maxdepth 1 -name "$name-*.dump" | sort | tail -n 1)"
    if [[ -z "$file" ]]; then
      echo "Belum ada backup untuk $name." >&2
      exit 1
    fi
    temporary="uji_pulih_$$"
    db createdb -U shafwah "$temporary"
    trap 'db dropdb -U shafwah --if-exists "$temporary"' EXIT
    db pg_restore --exit-on-error --no-owner -U shafwah -d "$temporary" <"$file"
    if difference="$(diff <(rows "$name") <(rows "$temporary"))"; then
      echo "Pulih utuh: $file sama dengan database $name."
    else
      echo "Pulih, tetapi jumlah baris berbeda (< sekarang, > backup). Wajar bila ada transaksi setelah backup:"
      echo "$difference"
    fi
    ;;
  *)
    echo "Pakai: ./backup.sh [simpan|uji]" >&2
    exit 2
    ;;
esac
