-- Tarif komisi dibekukan per item saat transaksi (SCRUM-19 R-01/R-02), supaya mengubah tarif menu
-- tidak menggeser rekap komisi bulan-bulan sebelumnya. NULL = menu belum bertarif (R-05, perlu
-- review); rekap lalu memakai tarif menu yang berlaku sampai Owner mengisinya.
ALTER TABLE customer_transaction_item ADD COLUMN commission_percent DOUBLE PRECISION;

-- Backfill item lama dengan tarif yang berlaku saat migrasi, persis aturan rekap sebelumnya
-- (paket 10%, selain itu tarif menu). Tabel ini append-only, jadi triggernya dimatikan hanya
-- selama UPDATE ini di dalam transaksi migrasi yang sama, lalu langsung dinyalakan lagi.
ALTER TABLE customer_transaction_item DISABLE TRIGGER immutable_customer_transaction_items;
UPDATE customer_transaction_item i
SET commission_percent = CASE
  WHEN i.treatment_type = 'PACKAGE' AND i.treatment_package_id IS NOT NULL THEN 10
  ELSE (SELECT t.staff_commission_value FROM treatment t WHERE t.id = i.treatment_id)
END;
ALTER TABLE customer_transaction_item ENABLE TRIGGER immutable_customer_transaction_items;
