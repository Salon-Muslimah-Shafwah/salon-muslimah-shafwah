-- Masa berlaku member (keputusan 2026-12-11): member berakhir otomatis sehari setelah
-- member_until (hari terakhir masih member, inklusif). Perpanjangan sebelum habis disambung
-- dari member_until; setelah habis dimulai lagi dari hari perpanjangan.
ALTER TABLE "customer" ADD COLUMN "member_until" DATE;

-- Member yang sudah ada mendapat satu periode awal 12 bulan sejak tanggal mulai.
UPDATE "customer"
SET "member_until" = ("member_since" + INTERVAL '12 months' - INTERVAL '1 day')::date
WHERE "member_since" IS NOT NULL;

ALTER TABLE "customer" ADD CONSTRAINT "customer_membership_period_check" CHECK (
  ("member_since" IS NULL AND "member_until" IS NULL)
  OR ("member_since" IS NOT NULL AND "member_until" IS NOT NULL AND "member_until" >= "member_since")
);

-- Pengaturan keanggotaan (satu baris). Lama masa member masih menunggu keputusan Owner;
-- 12 bulan hanya nilai awal. Biaya dan diskon member menyusul di tabel yang sama.
CREATE TABLE "membership_setting" (
  "id" INTEGER NOT NULL DEFAULT 1,
  "period_months" INTEGER NOT NULL DEFAULT 12,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Jakarta'),
  CONSTRAINT "membership_setting_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "membership_setting_single_row" CHECK ("id" = 1),
  CONSTRAINT "membership_setting_period_check" CHECK ("period_months" BETWEEN 1 AND 36)
);
INSERT INTO "membership_setting" ("id") VALUES (1);
