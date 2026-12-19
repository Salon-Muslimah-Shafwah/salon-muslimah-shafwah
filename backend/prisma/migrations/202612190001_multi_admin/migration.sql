-- Banyak akun login. Akun pertama (id 1) tetap Owner; akun lain bisa memakai semua fitur
-- kecuali mengelola akun. Akun tidak dihapus karena pos_audit/pos_session merujuknya.
ALTER TABLE "admin" DROP CONSTRAINT IF EXISTS admin_single_account;

CREATE SEQUENCE "admin_id_seq" OWNED BY "admin"."id";
-- id 1 dicadangkan untuk Owner (admin:create dan seed menulis id 1 langsung), jadi akun
-- tambahan selalu mulai dari 2.
SELECT setval('"admin_id_seq"', GREATEST(COALESCE((SELECT MAX("id") FROM "admin"), 1), 1), true);
ALTER TABLE "admin" ALTER COLUMN "id" SET DEFAULT nextval('"admin_id_seq"');

ALTER TABLE "admin" ADD COLUMN "is_owner" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "admin" ADD COLUMN "active" BOOLEAN NOT NULL DEFAULT true;
UPDATE "admin" SET "is_owner" = true WHERE "id" = 1;

CREATE UNIQUE INDEX "admin_username_key" ON "admin"("username");
