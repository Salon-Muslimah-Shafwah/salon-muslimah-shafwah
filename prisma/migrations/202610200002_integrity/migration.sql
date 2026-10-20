CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "Reservation" ADD CONSTRAINT "reservation_valid_interval"
  CHECK ("startsAt" < "endsAt" AND "endsAt" <= "blockedUntil");
ALTER TABLE "Reservation" ADD CONSTRAINT "reservation_staff_no_overlap"
  EXCLUDE USING gist (
    "staffId" WITH =,
    tstzrange("startsAt", "blockedUntil", '[)') WITH &&
  ) WHERE (status IN ('PENDING', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED'));

ALTER TABLE "Service" ADD CONSTRAINT "service_valid_values"
  CHECK (price >= 0 AND duration >= 15 AND duration <= 480 AND duration % 15 = 0);
ALTER TABLE "Product" ADD CONSTRAINT "product_valid_values"
  CHECK (stock >= 0 AND cost >= 0 AND price >= 0 AND threshold >= 0);
ALTER TABLE "MembershipTier" ADD CONSTRAINT "tier_valid_discount"
  CHECK ("discountBps" BETWEEN 0 AND 10000);
ALTER TABLE "BusinessHours" ADD CONSTRAINT "business_valid_hours"
  CHECK (weekday BETWEEN 0 AND 6 AND opens >= 0 AND closes <= 1439 AND opens < closes);
ALTER TABLE "StaffWorkingHours" ADD CONSTRAINT "staff_valid_hours"
  CHECK (weekday BETWEEN 0 AND 6 AND opens >= 0 AND closes <= 1439 AND opens < closes);
ALTER TABLE "StaffTimeOff" ADD CONSTRAINT "time_off_valid_interval"
  CHECK ("startsAt" < "endsAt");
ALTER TABLE "BusinessSettings" ADD CONSTRAINT "settings_valid_values"
  CHECK (id = 1 AND "bufferMinutes" BETWEEN 0 AND 60 AND "cancellationHours" BETWEEN 0 AND 168
    AND "taxBps" BETWEEN 0 AND 10000 AND "earnPerRupiah" > 0 AND "pointValue" > 0);
ALTER TABLE "Sale" ADD CONSTRAINT "sale_valid_totals"
  CHECK (subtotal >= 0 AND discount >= 0 AND discount <= subtotal AND tax >= 0
    AND total = subtotal - discount + tax AND "earnedPoints" >= 0 AND "redeemedPoints" >= 0);
ALTER TABLE "SaleItem" ADD CONSTRAINT "sale_item_valid_values"
  CHECK (quantity > 0 AND "unitPrice" >= 0 AND discount >= 0 AND discount <= "unitPrice" * quantity AND tax >= 0 AND total >= 0
    AND total = "unitPrice" * quantity - discount + tax
    AND (("serviceId" IS NULL) <> ("productId" IS NULL)));
ALTER TABLE "Payment" ADD CONSTRAINT "payment_valid_values"
  CHECK ((kind = 'PAYMENT' AND amount >= 0 AND tendered >= amount)
    OR (kind = 'REFUND' AND amount <= 0 AND tendered = -amount));
ALTER TABLE "LoyaltyPointTransaction" ADD CONSTRAINT "point_valid_kind"
  CHECK ((kind = 'EARN' AND amount > 0) OR (kind = 'REDEEM' AND amount < 0) OR (kind = 'REFUND' AND amount <> 0));
ALTER TABLE "InventoryMovement" ADD CONSTRAINT "movement_valid_values"
  CHECK (amount <> 0 AND kind IN ('SALE', 'REFUND', 'ADJUSTMENT', 'INITIAL'));

CREATE FUNCTION reject_ledger_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Financial history is append-only';
END;
$$;

CREATE TRIGGER immutable_points BEFORE UPDATE OR DELETE ON "LoyaltyPointTransaction"
  FOR EACH ROW EXECUTE FUNCTION reject_ledger_change();
CREATE TRIGGER immutable_payments BEFORE UPDATE OR DELETE ON "Payment"
  FOR EACH ROW EXECUTE FUNCTION reject_ledger_change();
CREATE TRIGGER immutable_sale_items BEFORE UPDATE OR DELETE ON "SaleItem"
  FOR EACH ROW EXECUTE FUNCTION reject_ledger_change();
CREATE TRIGGER immutable_inventory_movements BEFORE UPDATE OR DELETE ON "InventoryMovement"
  FOR EACH ROW EXECUTE FUNCTION reject_ledger_change();
CREATE TRIGGER immutable_audit_log BEFORE UPDATE OR DELETE ON "AuditLog"
  FOR EACH ROW EXECUTE FUNCTION reject_ledger_change();

CREATE FUNCTION protect_sale_history() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Sales cannot be deleted';
  END IF;
  IF (to_jsonb(NEW) - ARRAY['status', 'refundedAt', 'refundReason'])
    IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['status', 'refundedAt', 'refundReason'])
    OR OLD.status <> 'PAID' OR NEW.status <> 'REFUNDED'
    OR NEW."refundedAt" IS NULL OR COALESCE(length(NEW."refundReason"), 0) < 5 THEN
    RAISE EXCEPTION 'Sale history is immutable except for an explicit refund';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER immutable_sales BEFORE UPDATE OR DELETE ON "Sale"
  FOR EACH ROW EXECUTE FUNCTION protect_sale_history();

CREATE FUNCTION protect_point_balance() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE current_balance bigint;
BEGIN
  PERFORM id FROM "CustomerProfile" WHERE id = NEW."customerId" FOR UPDATE;
  SELECT COALESCE(SUM(amount), 0) INTO current_balance
    FROM "LoyaltyPointTransaction" WHERE "customerId" = NEW."customerId";
  IF current_balance + NEW.amount < 0 THEN
    RAISE EXCEPTION 'Point balance cannot be negative';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER nonnegative_point_balance BEFORE INSERT ON "LoyaltyPointTransaction"
  FOR EACH ROW EXECUTE FUNCTION protect_point_balance();
