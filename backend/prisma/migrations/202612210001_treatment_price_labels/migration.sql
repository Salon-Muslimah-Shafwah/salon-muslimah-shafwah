-- Nama tiap pilihan harga (mis. ["S","M","L","XL"]), urutannya sama dengan kolom prices.
-- NULL = pilihan harga tanpa nama, tampil sebagai nominal saja.
ALTER TABLE treatment ADD COLUMN price_labels TEXT;
