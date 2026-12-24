#!/usr/bin/env bash
# Buat database salon sungguhan yang kosong, tanpa menyentuh database yang sedang dipakai.
#   ./siapkan-salon.sh shafwah_salon 2026           akun dan stylist diambil dari database demo "shafwah"
#   ./siapkan-salon.sh shafwah_salon 2026 db_lain   sama, dari database lain
# Yang ikut: akun (hanya Owner yang aktif), stylist aktif yang bukan "dummy", "Pelanggan Umum", lalu
# menu dan paket dari pricelist tahun itu. Transaksi, booking, dan pelanggan contoh tidak ikut.
set -euo pipefail
umask 077
cd "$(dirname "$0")"

new="${1:-}"
year="${2:-}"
source="${3:-shafwah}"
for name in "$new" "$source"; do
  if [[ ! "$name" =~ ^[a-z][a-z0-9_]*$ ]]; then
    echo "Pakai: ./siapkan-salon.sh <database baru> <2026|2027> [database asal]" >&2
    exit 2
  fi
done
if [[ ! "$year" =~ ^202[67]$ || "$new" == "$source" ]]; then
  echo "Tahun harus 2026 atau 2027, dan database baru harus beda dari asalnya." >&2
  exit 2
fi

sql() { docker compose exec -T db psql -U shafwah -v ON_ERROR_STOP=1 -qtA -d "$@"; }
# Perintah backend yang sama, tetapi diarahkan ke database baru.
backend() {
  docker compose exec -T backend sh -c 'export PRISMA_HIDE_UPDATE_MESSAGE=1 DATABASE_URL="${DATABASE_URL%/*}/$1"; shift; exec "$@"' sh "$new" "$@"
}
copy() { # copy <tabel> <kolom tujuan> <query asal>
  sql "$source" -c "COPY ($3) TO STDOUT" | sql "$new" -c "COPY $1 ($2) FROM STDIN"
}

if [[ -n "$(sql postgres -c "SELECT 1 FROM pg_database WHERE datname = '$new'")" ]]; then
  echo "Database $new sudah ada. Tidak ada yang diubah." >&2
  exit 1
fi
docker compose exec -T db createdb -U shafwah "$new"
trap 'echo "Gagal, database $new dihapus lagi." >&2; docker compose exec -T db dropdb -U shafwah --if-exists "$new"' ERR

backend npx prisma migrate deploy >/dev/null
copy admin "id, name, password, phone_number, username, is_owner, active" \
  "SELECT id, name, password, phone_number, username, is_owner, is_owner FROM admin ORDER BY id"
# Nomor HP stylist di data contoh hanya karangan, jadi dikosongkan.
copy staff "id, active, name, role" \
  "SELECT id, active, name, role FROM staff WHERE active AND name NOT ILIKE '%dummy%' ORDER BY id"
copy customer "id, name, address, phone_number, last_visit_date, visit_count, total_visit_count" \
  "SELECT id, name, '-', '-', now() AT TIME ZONE 'Asia/Jakarta', 0, 0 FROM customer WHERE name ILIKE 'Pelanggan Umum%' ORDER BY id LIMIT 1"
for table in admin staff customer; do
  sql "$new" -c "SELECT setval(pg_get_serial_sequence('$table', 'id'), (SELECT max(id) FROM $table))" >/dev/null
done
backend npm run -s pricelist:apply -- "--daftar=$year" --terapkan | tail -n 3
trap - ERR

sql "$new" <<'SQL'
SELECT 'akun: ' || string_agg(username || CASE WHEN active THEN '' ELSE ' (nonaktif)' END, ', ' ORDER BY id) FROM admin;
SELECT 'stylist: ' || string_agg(name, ', ' ORDER BY id) FROM staff;
SELECT 'pelanggan: ' || string_agg(name, ', ' ORDER BY id) FROM customer;
SELECT 'menu: ' || count(*) FROM treatment WHERE active;
SELECT 'paket: ' || count(*) FROM treatment_package WHERE active;
SELECT 'transaksi: ' || count(*) FROM customer_transaction;
SELECT 'booking: ' || count(*) FROM appointment;
SQL
echo "Siap. Pakai dengan DB_NAME=$new dan DEMO_DATA=false di .env, lalu docker compose up -d backend."
