import { test } from "node:test";
import assert from "node:assert/strict";
import {
  allow,
  owns,
  jakartaParts,
  withinHours,
  overlap,
  canCancel,
  transition,
  priceSale,
  csvCell,
  allocateLineTotals,
} from "../src/lib/rules.ts";
import { hashPassword, verifyPassword } from "../src/lib/password.ts";
import { httpErrorMessage } from "../src/lib/http-errors.ts";
import {
  bookingSchema,
  registerSchema,
  saleSchema,
  staffUpdateSchema,
} from "../src/lib/validation.ts";

test("authentication and customer ownership are enforced", () => {
  assert.throws(() => allow(null, ["OWNER"]), { status: 401 });
  assert.throws(() => allow({ id: "1", role: "THERAPIST" }, ["OWNER"]), { status: 403 });
  assert.throws(() => owns({ id: "1", role: "CUSTOMER", customerId: "a" }, "b"), { status: 403 });
  assert.doesNotThrow(() => owns({ id: "1", role: "CUSTOMER", customerId: "a" }, "a"));
  assert.doesNotThrow(() => owns({ id: "1", role: "CASHIER" }, "b"));
});

test("HTTP failures provide Indonesian session, permission, timeout and network errors", () => {
  assert.match(httpErrorMessage(401), /masuk kembali/);
  assert.match(httpErrorMessage(403), /akses/);
  assert.match(httpErrorMessage(0, "ECONNABORTED"), /terlalu lama/);
  assert.match(httpErrorMessage(0), /Koneksi/);
  assert.equal(httpErrorMessage(422, undefined, "Pilih layanan."), "Pilih layanan.");
  assert.match(httpErrorMessage(500), /gagal/);
});

test("Jakarta date rolls over from UTC", () => {
  assert.deepEqual(jakartaParts(new Date("2026-10-20T18:00:00Z")), {
    day: "2026-10-21",
    weekday: 3,
    minute: 60,
  });
  assert.throws(() => jakartaParts(new Date("invalid")));
});

test("working hours reject closed, missing, cross-day, early and late appointments", () => {
  const start = new Date("2026-10-20T09:00:00+07:00");
  const end = new Date("2026-10-20T10:00:00+07:00");
  assert.doesNotThrow(() => withinHours(start, end, { opens: 540, closes: 600 }));
  assert.throws(() => withinHours(start, end, null));
  assert.throws(() => withinHours(start, end, { opens: 540, closes: 1080, closed: true }));
  assert.throws(() => withinHours(start, end, { opens: 600, closes: 1080 }));
  assert.throws(() => withinHours(start, end, { opens: 540, closes: 590 }));
  assert.throws(() =>
    withinHours(start, new Date("2026-10-21T01:00:00+07:00"), { opens: 0, closes: 1439 }),
  );
});

test("adjacent intervals are available, buffered overlaps are blocked", () => {
  const at = (minute: number) => new Date(minute * 60000);
  assert.equal(overlap(at(0), at(60), at(60), at(90)), false);
  assert.equal(overlap(at(0), at(75), at(60), at(90)), true);
  assert.equal(overlap(at(15), at(20), at(0), at(90)), true);
});

test("cancellation policy includes the exact boundary", () => {
  const now = new Date("2026-10-20T00:00:00Z");
  assert.doesNotThrow(() => canCancel(new Date("2026-10-21T00:00:00Z"), 24, now));
  assert.throws(() => canCancel(new Date("2026-10-20T23:59:59Z"), 24, now));
});

test("booking status follows the allowed progression", () => {
  assert.doesNotThrow(() => transition("CONFIRMED", "IN_PROGRESS"));
  assert.doesNotThrow(() => transition("IN_PROGRESS", "COMPLETED"));
  assert.throws(() => transition("CANCELLED", "CONFIRMED"));
  assert.throws(() => transition("CONFIRMED", "COMPLETED"));
});

test("POS uses integer rounding, membership discount, redemption, tax and accrual", () => {
  assert.deepEqual(priceSale([{ unitPrice: 100001, quantity: 1 }], 500, 1100, 10, 100, 10000), {
    subtotal: 100001,
    discount: 6000,
    tax: 10340,
    total: 104341,
    earnedPoints: 9,
  });
  assert.equal(priceSale([{ unitPrice: 0, quantity: 1 }], 0, 0, 0, 100, 10000).total, 0);
  assert.throws(() => priceSale([], 0, 0, 0, 100, 10000));
  assert.throws(() => priceSale([{ unitPrice: 100, quantity: 1 }], 0, 0, 2, 100, 10000));
  assert.throws(() => priceSale([{ unitPrice: 1.5, quantity: 1 }], 0, 0, 0, 100, 10000));
  assert.throws(() =>
    priceSale([{ unitPrice: 2_000_000_000, quantity: 100 }], 0, 0, 0, 100, 10000),
  );
  assert.throws(() => priceSale([{ unitPrice: 100, quantity: -1 }], 0, 0, 0, 100, 10000));
});

test("CSV protects spreadsheet formulas and escapes quoted names", () => {
  assert.equal(
    csvCell('=HYPERLINK("https://example.com")'),
    '"\'=HYPERLINK(""https://example.com"")"',
  );
  assert.equal(csvCell('Perawatan "A"'), '"Perawatan ""A"""');
});

test("item allocations preserve totals, zero-price lines and large integer precision", () => {
  const lines = allocateLineTotals(
    [
      { unitPrice: 1, quantity: 1 },
      { unitPrice: 1, quantity: 1 },
      { unitPrice: 0, quantity: 1 },
    ],
    1,
    1,
  );
  assert.equal(
    lines.reduce((sum, line) => sum + line.discount, 0),
    1,
  );
  assert.equal(
    lines.reduce((sum, line) => sum + line.tax, 0),
    1,
  );
  assert.equal(
    lines.reduce((sum, line) => sum + line.total, 0),
    2,
  );
  assert.ok(lines.every((line) => line.total >= 0));
  const large = allocateLineTotals(
    [
      { unitPrice: 999999999, quantity: 1 },
      { unitPrice: 1000000001, quantity: 1 },
    ],
    1999999999,
    1,
  );
  assert.equal(
    large.reduce((sum, line) => sum + line.total, 0),
    2,
  );
});

test("password hashes use unique salts and reject incorrect passwords", async () => {
  const first = await hashPassword("contoh-password-aman");
  const second = await hashPassword("contoh-password-aman");
  assert.notEqual(first, second);
  assert.equal(await verifyPassword("contoh-password-aman", first), true);
  assert.equal(await verifyPassword("password-salah", first), false);
  assert.equal(await verifyPassword("contoh-password-aman", "malformed"), false);
});

test("API schemas reject bad input and normalize Indonesian phone numbers", () => {
  const account = registerSchema.parse({
    name: "Pelanggan Uji",
    email: "tes@example.com",
    phone: "081234567890",
    password: "password-contoh-aman",
  });
  assert.equal(account.phone, "6281234567890");
  assert.equal(
    bookingSchema.safeParse({ requestKey: "bad", serviceIds: ["a"], startsAt: "tomorrow" }).success,
    false,
  );
  assert.equal(
    saleSchema.safeParse({ requestKey: "bad", items: [], method: "ONLINE_QRIS", tendered: -1 })
      .success,
    false,
  );
  assert.equal(
    staffUpdateSchema.safeParse({
      active: true,
      serviceIds: [],
      hours: [{ weekday: 1, opens: 600, closes: 540 }],
    }).success,
    false,
  );
});
