-- Item paket yang dimuat tanpa persen komisi dihitung dari harga komponen saat ini, jadi komisinya
-- ikut bergeser begitu harga menu berganti. Bekukan persennya sekarang, persis hasil rekap saat ini.
-- Tabel ini append-only, jadi triggernya dimatikan hanya selama UPDATE ini di dalam transaksi migrasi
-- yang sama, lalu langsung dinyalakan lagi (pola yang sama dengan 202612030001).
ALTER TABLE customer_transaction_item DISABLE TRIGGER immutable_customer_transaction_items;
UPDATE customer_transaction_item
SET commission_percent = package_commission_percent(treatment_package_id, price)
WHERE commission_percent IS NULL AND treatment_type = 'PACKAGE' AND treatment_package_id IS NOT NULL;
ALTER TABLE customer_transaction_item ENABLE TRIGGER immutable_customer_transaction_items;
