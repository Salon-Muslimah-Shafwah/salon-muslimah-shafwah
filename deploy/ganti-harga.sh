#!/usr/bin/env bash
# Ganti daftar harga di Kasir, website, dan chatbot sekaligus.
#   ./ganti-harga.sh 2027              hanya menampilkan perubahannya
#   ./ganti-harga.sh 2027 --terapkan   backup, simpan, lalu chatbot ikut pindah
# Transaksi lama menyimpan harga dan persen komisinya sendiri, jadi tidak ikut berubah.
set -euo pipefail
umask 077
cd "$(dirname "$0")"

year="${1:-}"
case "$year" in
  2026) kb=data/kb_publik_2026.json ;;
  2027) kb=data/kb_publik.json ;;
  *)
    echo "Pakai: ./ganti-harga.sh <2026|2027> [--terapkan]" >&2
    exit 2
    ;;
esac
prices() { docker compose exec -T backend npm run -s pricelist:apply -- "--daftar=$year" "$@"; }
if [[ "${2:-}" != --terapkan ]]; then
  prices
  exit
fi

env_value() { sed -n "s/^$1=//p" .env | tail -n 1 | tr -d "\"'[:space:]"; }
set_kb() {
  if grep -q '^KB_INPUT=' .env; then
    sed -i "s|^KB_INPUT=.*|KB_INPUT=$1|" .env
  else
    printf '\nKB_INPUT=%s\n' "$1" >>.env
  fi
}
start_chatbot() { docker compose up -d --no-build --no-deps --wait --wait-timeout 360 chatbot; }

name="$(env_value DB_NAME)"
ledger() {
  docker compose exec -T db psql -U shafwah -d "${name:-shafwah}" -v ON_ERROR_STOP=1 -tA <<'SQL'
SELECT count(*), coalesce(sum(price), 0),
  md5(coalesce(string_agg(concat_ws(':', id, price, commission_percent), ',' ORDER BY id), ''))
FROM customer_transaction_item;
SQL
}

date '+%F %T mulai ganti harga'
chatbot=false
if docker compose config --services | grep -qx chatbot; then
  chatbot=true
  if ! docker compose exec -T chatbot test -f "$kb"; then
    echo "Chatbot belum punya $kb. Tidak ada yang diubah." >&2
    exit 1
  fi
fi

./backup.sh
before="$(ledger)"
prices --terapkan
if [[ "$(ledger)" != "$before" ]]; then
  echo "Riwayat transaksi berubah selama harga diganti. Cek sebelum lanjut; backup ada di backups/." >&2
  exit 1
fi
echo "Riwayat transaksi tidak berubah: $before"

if $chatbot; then
  old="$(env_value KB_INPUT)"
  set_kb "$kb"
  if ! start_chatbot; then
    echo "Chatbot gagal start dengan $kb, dikembalikan ke daftar lama. Harga di Kasir dan website sudah $year." >&2
    set_kb "${old:-data/kb_publik.json}"
    start_chatbot
    exit 1
  fi
fi
date "+%F %T selesai: Kasir, website, dan chatbot memakai harga $year"
