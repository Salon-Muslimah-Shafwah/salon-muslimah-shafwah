-- Reservasi janji temu (SCRUM-51): dari formulir publik/chatbot (status NEW) atau dicatat kasir dari
-- WhatsApp, Google Maps, telepon (langsung CONFIRMED). Tabel baru bersnake_case; model lama
-- "Reservation" (aplikasi sebelumnya) tidak dipakai API v2.
-- visit_date + visit_time adalah jam dinding WIB. created_at/updated_at juga jam dinding WIB,
-- sama seperti customer_transaction.date.
CREATE TABLE "appointment" (
    "id" BIGSERIAL NOT NULL,
    "customer_name" VARCHAR(255) NOT NULL,
    "phone_number" VARCHAR(32) NOT NULL,
    "customer_id" BIGINT,
    "visit_date" DATE NOT NULL,
    "visit_time" VARCHAR(5) NOT NULL,
    "staff_id" BIGINT,
    "notes" TEXT,
    "source" VARCHAR(16) NOT NULL,
    "status" VARCHAR(16) NOT NULL DEFAULT 'NEW',
    "cancel_reason" TEXT,
    "transaction_id" BIGINT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Jakarta'),
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Jakarta'),

    CONSTRAINT "appointment_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "appointment_visit_time_check" CHECK ("visit_time" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
    CONSTRAINT "appointment_source_check"
      CHECK ("source" IN ('FORM', 'CHATBOT', 'WHATSAPP', 'GOOGLE_MAPS', 'PHONE')),
    CONSTRAINT "appointment_status_check" CHECK ("status" IN ('NEW', 'CONFIRMED', 'DONE', 'CANCELLED')),
    -- Selesai = sudah dibayar di Kasir; dibatalkan wajib beralasan.
    CONSTRAINT "appointment_done_check" CHECK (("status" = 'DONE') = ("transaction_id" IS NOT NULL)),
    CONSTRAINT "appointment_cancel_reason_check"
      CHECK ("status" <> 'CANCELLED' OR "cancel_reason" IS NOT NULL)
);

CREATE TABLE "appointment_item" (
    "id" BIGSERIAL NOT NULL,
    "appointment_id" BIGINT NOT NULL,
    "treatment_id" BIGINT,
    "treatment_package_id" BIGINT,

    CONSTRAINT "appointment_item_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "appointment_item_target_check" CHECK (num_nonnulls("treatment_id", "treatment_package_id") = 1)
);

CREATE UNIQUE INDEX "appointment_transaction_id_key" ON "appointment"("transaction_id");
CREATE INDEX "appointment_visit_idx" ON "appointment"("visit_date", "visit_time");
CREATE INDEX "appointment_phone_status_idx" ON "appointment"("phone_number", "status");
CREATE INDEX "appointment_item_appointment_idx" ON "appointment_item"("appointment_id");

ALTER TABLE "appointment" ADD CONSTRAINT "appointment_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "appointment" ADD CONSTRAINT "appointment_staff_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "staff"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "appointment" ADD CONSTRAINT "appointment_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "customer_transaction"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "appointment_item" ADD CONSTRAINT "appointment_item_appointment_id_fkey" FOREIGN KEY ("appointment_id") REFERENCES "appointment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "appointment_item" ADD CONSTRAINT "appointment_item_treatment_id_fkey" FOREIGN KEY ("treatment_id") REFERENCES "treatment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "appointment_item" ADD CONSTRAINT "appointment_item_treatment_package_id_fkey" FOREIGN KEY ("treatment_package_id") REFERENCES "treatment_package"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
