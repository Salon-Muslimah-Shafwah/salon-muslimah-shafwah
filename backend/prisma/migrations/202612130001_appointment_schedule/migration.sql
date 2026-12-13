-- Jadwal reservasi (keputusan 2026-12-13): kuota booking per jam dan penutupan tanggal/jam.
-- Pengaturan satu baris seperti membership_setting. Kuota 3 hanya nilai awal, menunggu Owner.
CREATE TABLE "appointment_setting" (
  "id" INTEGER NOT NULL DEFAULT 1,
  "slot_capacity" INTEGER NOT NULL DEFAULT 3,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Jakarta'),
  CONSTRAINT "appointment_setting_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "appointment_setting_single_row" CHECK ("id" = 1),
  CONSTRAINT "appointment_setting_capacity_check" CHECK ("slot_capacity" BETWEEN 1 AND 20)
);
INSERT INTO "appointment_setting" ("id") VALUES (1);

-- closed_time kosong = tutup seharian; terisi = satu jam saja ("10:00" mencakup 10.00–10.59).
CREATE TABLE "appointment_closure" (
  "id" BIGSERIAL NOT NULL,
  "closed_date" DATE NOT NULL,
  "closed_time" VARCHAR(5),
  "reason" VARCHAR(100),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Jakarta'),
  CONSTRAINT "appointment_closure_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "appointment_closure_time_check" CHECK ("closed_time" ~ '^([01][0-9]|2[0-3]):00$')
);
CREATE UNIQUE INDEX "appointment_closure_slot_key"
  ON "appointment_closure" ("closed_date", COALESCE("closed_time", ''));
