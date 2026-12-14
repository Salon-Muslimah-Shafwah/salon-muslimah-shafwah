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
  -- Tutup Kasir (SCRUM-52): baris dengan opening_cash adalah tutup kasir.
  IF EXISTS (
    SELECT 1 FROM cash_reconciliation WHERE opening_cash IS NOT NULL
    GROUP BY date HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'More than one cash closing for a date';
  END IF;
  IF EXISTS (
    SELECT 1 FROM cash_reconciliation
    WHERE opening_cash IS NOT NULL AND (
      round((opening_cash + cash_sales - cash_out)::numeric, 2) <> round(expected_cash::numeric, 2)
      OR round((actual_cash - expected_cash)::numeric, 2) <> round(difference::numeric, 2)
      OR status IS DISTINCT FROM CASE WHEN difference = 0 THEN 'MATCH'
        WHEN difference > 0 THEN 'SURPLUS' ELSE 'DEFICIT' END
    )
  ) THEN
    RAISE EXCEPTION 'Cash closing totals or status are inconsistent';
  END IF;
  BEGIN
    INSERT INTO cash_reconciliation (id, actual_cash, date, difference, expected_cash, status,
      opening_cash, opening_cash_source, cash_out, cash_sales, qris_sales, transfer_sales,
      cash_count, qris_count, transfer_count, qris_checked, transfer_checked, updated_at)
      VALUES (-1, 95000, '2030-01-01', -5000, 100000, 'DEFICIT', 100000, 'MANUAL', 0, 0, 0, 0,
        0, 0, 0, false, false, now());
    RAISE EXCEPTION 'Cash closing difference without a note was accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  BEGIN
    INSERT INTO cash_reconciliation (id, actual_cash, date, difference, expected_cash, status,
      opening_cash, opening_cash_source, cash_out, cash_sales, qris_sales, transfer_sales,
      cash_count, qris_count, transfer_count, qris_checked, transfer_checked, updated_at)
      VALUES (-1, 80000, '2030-01-01', 0, 80000, 'MATCH', 100000, 'MANUAL', 20000, 0, 0, 0,
        0, 0, 0, false, false, now());
    RAISE EXCEPTION 'Cash out without a note was accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  BEGIN
    INSERT INTO customer (address, last_visit_date, name, phone_number, total_visit_count,
      visit_count, member_since)
      VALUES ('-', now(), 'db-check-member', 'db-check-member', 0, 0, DATE '2030-01-01');
    RAISE EXCEPTION 'Member without an end date was accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  BEGIN
    INSERT INTO customer (address, last_visit_date, name, phone_number, total_visit_count,
      visit_count, member_since, member_until)
      VALUES ('-', now(), 'db-check-member', 'db-check-member', 0, 0, DATE '2030-01-01',
        DATE '2029-12-31');
    RAISE EXCEPTION 'Membership ending before it starts was accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  BEGIN
    INSERT INTO membership_setting (id, period_months) VALUES (2, 12);
    RAISE EXCEPTION 'A second membership setting row was accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  BEGIN
    UPDATE membership_setting SET period_months = 0 WHERE id = 1;
    RAISE EXCEPTION 'Membership period of zero months was accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  BEGIN
    UPDATE appointment_setting SET slot_capacity = 0 WHERE id = 1;
    RAISE EXCEPTION 'Appointment capacity of zero was accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  BEGIN
    INSERT INTO appointment_closure (closed_date, closed_time) VALUES (DATE '2030-01-01', '10:30');
    RAISE EXCEPTION 'Appointment closure off the hour was accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  BEGIN
    INSERT INTO appointment_closure (closed_date) VALUES (DATE '2030-01-01'), (DATE '2030-01-01');
    RAISE EXCEPTION 'Duplicate whole-day closure was accepted';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
  BEGIN
    UPDATE whatsapp_setting SET reminder_time = '22:00' WHERE id = 1;
    RAISE EXCEPTION 'WhatsApp reminder at night was accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  BEGIN
    INSERT INTO whatsapp_message (kind, phone_number, body) VALUES ('CONFIRMED', '0', 'x');
    RAISE EXCEPTION 'WhatsApp notification without an appointment was accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  BEGIN
    INSERT INTO whatsapp_message (appointment_id, kind, phone_number, body, visit_date, visit_time)
    SELECT -1, 'REMINDER', '0', 'x', DATE '2030-01-01', '10:00' FROM generate_series(1, 2);
    RAISE EXCEPTION 'Duplicate WhatsApp reminder was accepted';
  EXCEPTION WHEN unique_violation THEN NULL;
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
