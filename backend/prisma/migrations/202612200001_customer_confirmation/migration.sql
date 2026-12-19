-- Konfirmasi dua pihak dan batal otomatis (keputusan 2026-12-20). Hanya reservasi dari formulir publik
-- yang punya token; token kosong = konfirmasi pelanggan tidak diperlukan (dicatat kasir, data lama).
ALTER TABLE "appointment"
  ADD COLUMN "confirm_token" VARCHAR(64),
  ADD COLUMN "customer_confirmed_at" TIMESTAMP(3);
CREATE UNIQUE INDEX "appointment_confirm_token_key" ON "appointment" ("confirm_token");

ALTER TABLE "whatsapp_setting" ADD COLUMN "auto_cancel" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "whatsapp_message" DROP CONSTRAINT "whatsapp_message_kind_check";
ALTER TABLE "whatsapp_message" ADD CONSTRAINT "whatsapp_message_kind_check"
  CHECK ("kind" IN ('REQUEST', 'CONFIRMED', 'CANCELLED', 'RESCHEDULED', 'REMINDER', 'TEST'));
