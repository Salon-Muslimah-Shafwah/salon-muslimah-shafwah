-- Pesan WhatsApp otomatis untuk reservasi (keputusan 2026-12-13), dikirim lewat gateway scan QR.
-- Pengaturan satu baris seperti appointment_setting.
CREATE TABLE "whatsapp_setting" (
  "id" INTEGER NOT NULL DEFAULT 1,
  "send_confirmed" BOOLEAN NOT NULL DEFAULT true,
  "send_cancelled" BOOLEAN NOT NULL DEFAULT true,
  "send_rescheduled" BOOLEAN NOT NULL DEFAULT true,
  "send_reminder" BOOLEAN NOT NULL DEFAULT true,
  "reminder_time" VARCHAR(5) NOT NULL DEFAULT '10:00',
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Jakarta'),
  CONSTRAINT "whatsapp_setting_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "whatsapp_setting_single_row" CHECK ("id" = 1),
  CONSTRAINT "whatsapp_setting_reminder_time_check" CHECK ("reminder_time" ~ '^(0[89]|1[0-8]):00$')
);
INSERT INTO "whatsapp_setting" ("id") VALUES (1);

-- Antrean sekaligus riwayat. Jadwal yang disebut pesan ikut disimpan supaya pesan basi tidak terkirim.
-- Pesan uji (TEST) tidak punya reservasi.
CREATE TABLE "whatsapp_message" (
  "id" BIGSERIAL NOT NULL,
  "appointment_id" BIGINT,
  "kind" VARCHAR(16) NOT NULL,
  "phone_number" VARCHAR(32) NOT NULL,
  "body" TEXT NOT NULL,
  "visit_date" DATE,
  "visit_time" VARCHAR(5),
  "status" VARCHAR(16) NOT NULL DEFAULT 'PENDING',
  "reason" VARCHAR(200),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Jakarta'),
  "queued_at" TIMESTAMP(3) NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Jakarta'),
  "finished_at" TIMESTAMP(3),
  CONSTRAINT "whatsapp_message_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "whatsapp_message_appointment_id_fkey" FOREIGN KEY ("appointment_id")
    REFERENCES "appointment" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "whatsapp_message_kind_check"
    CHECK ("kind" IN ('CONFIRMED', 'CANCELLED', 'RESCHEDULED', 'REMINDER', 'TEST')),
  CONSTRAINT "whatsapp_message_status_check"
    CHECK ("status" IN ('PENDING', 'SENDING', 'SENT', 'FAILED', 'SKIPPED')),
  CONSTRAINT "whatsapp_message_appointment_check" CHECK (
    ("kind" = 'TEST') = ("appointment_id" IS NULL)
    AND ("appointment_id" IS NULL) = ("visit_date" IS NULL)
    AND ("appointment_id" IS NULL) = ("visit_time" IS NULL)
  )
);
CREATE INDEX "whatsapp_message_appointment_idx" ON "whatsapp_message" ("appointment_id", "id");
CREATE INDEX "whatsapp_message_status_idx" ON "whatsapp_message" ("status", "id");
-- Satu pengingat per jadwal, walau ada dua proses backend.
CREATE UNIQUE INDEX "whatsapp_message_reminder_key"
  ON "whatsapp_message" ("appointment_id", "visit_date", "visit_time") WHERE "kind" = 'REMINDER';
