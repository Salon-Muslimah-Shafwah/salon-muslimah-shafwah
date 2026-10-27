ALTER TABLE "CustomerProfile"
  ADD COLUMN "dateOfBirth" DATE,
  ADD COLUMN "active" BOOLEAN NOT NULL DEFAULT true,
  ADD CONSTRAINT "CustomerProfile_birth_date_valid"
    CHECK ("dateOfBirth" IS NULL OR "dateOfBirth" BETWEEN DATE '0001-01-01' AND (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Jakarta')::date);

CREATE INDEX "CustomerProfile_birthday_idx"
  ON "CustomerProfile" (EXTRACT(MONTH FROM "dateOfBirth"), EXTRACT(DAY FROM "dateOfBirth"))
  WHERE "dateOfBirth" IS NOT NULL;

CREATE INDEX "SaleItem_saleId_serviceId_idx" ON "SaleItem" ("saleId", "serviceId");
