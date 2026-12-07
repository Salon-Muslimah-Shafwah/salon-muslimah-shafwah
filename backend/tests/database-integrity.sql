BEGIN;
DO $$
BEGIN
  INSERT INTO "User" (id, name, email, "passwordHash", role)
    VALUES ('db-check-staff', 'Staf uji', 'db-check@example.com', 'test-only', 'THERAPIST');
  INSERT INTO "StaffProfile" (id, "userId") VALUES ('db-check-staff', 'db-check-staff');
  INSERT INTO "CustomerProfile" (id, name, phone) VALUES ('db-check-customer', 'Pelanggan uji', 'db-check-phone');
  INSERT INTO "Reservation" (id, "requestKey", "customerId", "staffId", "startsAt", "endsAt", "blockedUntil")
    VALUES ('db-check-booking', 'db-check-booking', 'db-check-customer', 'db-check-staff',
      '2030-01-01 09:00+07', '2030-01-01 10:00+07', '2030-01-01 10:15+07');
  BEGIN
    INSERT INTO "Reservation" (id, "requestKey", "customerId", "staffId", "startsAt", "endsAt", "blockedUntil")
      VALUES ('db-check-conflict', 'db-check-conflict', 'db-check-customer', 'db-check-staff',
        '2030-01-01 10:00+07', '2030-01-01 11:00+07', '2030-01-01 11:15+07');
    RAISE EXCEPTION 'Overlapping reservation was accepted';
  EXCEPTION WHEN exclusion_violation THEN NULL;
  END;
  INSERT INTO "Reservation" (id, "requestKey", "customerId", "staffId", "startsAt", "endsAt", "blockedUntil")
    VALUES ('db-check-adjacent', 'db-check-adjacent', 'db-check-customer', 'db-check-staff',
      '2030-01-01 10:15+07', '2030-01-01 11:00+07', '2030-01-01 11:15+07');
  INSERT INTO "Product" (id, sku, name, cost, price, stock) VALUES ('db-check-product', 'DB-CHECK', 'Produk uji', 0, 1000, 1);
  BEGIN
    UPDATE "Product" SET stock = -1 WHERE id = 'db-check-product';
    RAISE EXCEPTION 'Negative stock was accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  INSERT INTO "Sale" (id, invoice, "requestKey", "createdBy", "customerId", subtotal, discount, tax, total, "discountBps", "pointValue")
    VALUES ('db-check-sale', 'DB-CHECK-INVOICE', 'db-check-sale', 'db-check-staff', 'db-check-customer', 1000, 0, 0, 1000, 0, 100);
  INSERT INTO "LoyaltyPointTransaction" (id, "customerId", "saleId", kind, amount)
    VALUES ('db-check-earn', 'db-check-customer', 'db-check-sale', 'EARN', 5);
  BEGIN
    INSERT INTO "LoyaltyPointTransaction" (id, "customerId", "saleId", kind, amount)
      VALUES ('db-check-redeem', 'db-check-customer', 'db-check-sale', 'REDEEM', -6);
    RAISE EXCEPTION 'Negative point balance was accepted' USING ERRCODE = 'check_violation';
  EXCEPTION WHEN raise_exception THEN NULL;
  END;
  BEGIN
    UPDATE "LoyaltyPointTransaction" SET amount = 500 WHERE id = 'db-check-earn';
    RAISE EXCEPTION 'Point ledger mutation was accepted' USING ERRCODE = 'check_violation';
  EXCEPTION WHEN raise_exception THEN NULL;
  END;
  BEGIN
    UPDATE "Sale" SET total = 999 WHERE id = 'db-check-sale';
    RAISE EXCEPTION 'Sale total mutation was accepted' USING ERRCODE = 'check_violation';
  EXCEPTION WHEN raise_exception THEN NULL;
  END;
  BEGIN
    UPDATE "Sale" SET status = 'REFUNDED', "refundedAt" = NOW(), "refundReason" = NULL WHERE id = 'db-check-sale';
    RAISE EXCEPTION 'Refund without reason was accepted' USING ERRCODE = 'check_violation';
  EXCEPTION WHEN raise_exception THEN NULL;
  END;
  BEGIN
    INSERT INTO "Sale" (id, invoice, "requestKey", "createdBy", subtotal, discount, tax, total, "discountBps", "pointValue")
      VALUES ('db-check-duplicate', 'DB-CHECK-INVOICE', 'db-check-other', 'db-check-staff', 1000, 0, 0, 1000, 0, 100);
    RAISE EXCEPTION 'Duplicate invoice was accepted';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
  INSERT INTO appointment (id, customer_name, phone_number, visit_date, visit_time, source)
    VALUES (-1, 'Reservasi uji', '081200000000', '2030-01-01', '09:00', 'FORM');
  BEGIN
    UPDATE appointment SET status = 'DONE' WHERE id = -1;
    RAISE EXCEPTION 'Done appointment without transaction was accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  BEGIN
    UPDATE appointment SET status = 'CANCELLED' WHERE id = -1;
    RAISE EXCEPTION 'Cancelled appointment without reason was accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  BEGIN
    UPDATE appointment SET visit_time = '9:00' WHERE id = -1;
    RAISE EXCEPTION 'Malformed appointment time was accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  BEGIN
    INSERT INTO appointment_item (appointment_id) VALUES (-1);
    RAISE EXCEPTION 'Appointment item without service was accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'immutable_customer_transaction_items' AND tgenabled = 'O'
  ) THEN
    RAISE EXCEPTION 'Transaction item ledger trigger is not enabled';
  END IF;
END;
$$;
ROLLBACK;
SELECT 'Database integrity checks passed' AS result;
