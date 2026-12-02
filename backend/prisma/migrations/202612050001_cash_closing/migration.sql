-- Tutup Kasir (SCRUM-52): rekonsiliasi kas harian dari halaman kasir memakai tabel lama
-- cash_reconciliation supaya GET /finance tetap melihat semua rekonsiliasi. Baris tutup kasir
-- dikenali dari opening_cash yang terisi; baris lama dan POST /finance/reconciliations tetap NULL.
-- Kas seharusnya = opening_cash + cash_sales - cash_out. Satu tutup kasir per tanggal dijaga
-- advisory lock di services/cash-closing.ts dan diperiksa tests/database-integrity.sql.
-- updated_at adalah jam dinding WIB, sama seperti created_at.
ALTER TABLE "cash_reconciliation"
    ADD COLUMN "opening_cash" DOUBLE PRECISION,
    ADD COLUMN "opening_cash_source" VARCHAR(8),
    ADD COLUMN "cash_out" DOUBLE PRECISION,
    ADD COLUMN "cash_out_note" TEXT,
    ADD COLUMN "cash_sales" DOUBLE PRECISION,
    ADD COLUMN "qris_sales" DOUBLE PRECISION,
    ADD COLUMN "transfer_sales" DOUBLE PRECISION,
    ADD COLUMN "cash_count" INTEGER,
    ADD COLUMN "qris_count" INTEGER,
    ADD COLUMN "transfer_count" INTEGER,
    ADD COLUMN "qris_checked" BOOLEAN,
    ADD COLUMN "transfer_checked" BOOLEAN,
    ADD COLUMN "denominations" JSONB,
    ADD COLUMN "updated_at" TIMESTAMP(3);

ALTER TABLE "cash_reconciliation" ADD CONSTRAINT "cash_reconciliation_closing_check" CHECK (
    "opening_cash" IS NULL OR (
        "opening_cash" >= 0
        AND "opening_cash_source" IN ('AUTO', 'MANUAL')
        AND "cash_out" >= 0
        AND ("cash_out" = 0 OR length(btrim(coalesce("cash_out_note", ''))) > 0)
        AND "cash_sales" >= 0 AND "qris_sales" >= 0 AND "transfer_sales" >= 0
        AND "cash_count" >= 0 AND "qris_count" >= 0 AND "transfer_count" >= 0
        AND "qris_checked" IS NOT NULL AND "transfer_checked" IS NOT NULL
        AND "updated_at" IS NOT NULL
        AND ("difference" = 0 OR length(btrim(coalesce("notes", ''))) > 0)
    )
);

CREATE INDEX "cash_reconciliation_date_idx" ON "cash_reconciliation"("date");
