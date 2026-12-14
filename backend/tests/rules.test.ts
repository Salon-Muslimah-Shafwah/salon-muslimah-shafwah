import { test } from "node:test";
import assert from "node:assert/strict";
import {
  cents,
  treatmentPrice,
  treatmentPrices,
  voucherCovers,
  voucherDiscount,
  wallTime,
  jsonValue,
  csvCell,
} from "../src/lib/rules.js";
import { hashPassword, verifyPassword } from "../src/lib/password.js";

test("tarif Fixed, Option dan Range divalidasi terhadap katalog", () => {
  assert.equal(treatmentPrice("Fixed", [25000]), 25000);
  assert.equal(treatmentPrice("Option", [20000, 30000], 30000), 30000);
  assert.equal(treatmentPrice("Range", [20000, 50000], 40000.25), 40000.25);
  for (const work of [
    () => treatmentPrice("Fixed", [25000], 1),
    () => treatmentPrice("Option", [20000, 30000]),
    () => treatmentPrice("Option", [20000], 500),
    () => treatmentPrice("Range", [20000, 50000], 50001),
    () => treatmentPrices("[null]"),
    () => treatmentPrices("{}"),
    () => treatmentPrices(null),
  ])
    assert.throws(work);
  assert.deepEqual(treatmentPrices("[20000.0, 30000.0]"), [20000, 30000]);
});
test("diskon hanya dikenakan pada item yang memenuhi syarat dan tidak melebihi nilainya", () => {
  assert.equal(voucherDiscount(100000, 40000, "PERCENTAGE", 10, 100000), 4000);
  assert.equal(voucherDiscount(100000, 40000, "FIXED_AMOUNT", 50000, 0), 40000);
  assert.equal(voucherDiscount(100.15, 100.15, "PERCENTAGE", 10, 0), 10.01);
  assert.throws(() => voucherDiscount(1000, 1000, "PERCENTAGE", 101, 0));
  assert.throws(() => voucherDiscount(1000, 1000, "PERCENTAGE", 10, 2000));
  assert.throws(() => voucherDiscount(1000, 0, "PERCENTAGE", 10, 0));
  for (const value of [-1, NaN, Infinity, 0.001, 2_000_000_001]) assert.throws(() => cents(value));
  assert.equal(cents(0.1 + 0.2), 30);
});
test("daftar menu voucher: hanya yang tercantum, atau semua kecuali yang tercantum", () => {
  const single = (id: bigint) => ({ treatmentId: id, treatmentPackageId: null });
  const pack = (id: bigint) => ({ treatmentId: null, treatmentPackageId: id });
  const listed = { treatmentIds: [17n], packageIds: [3n] };
  const only = { ...listed, appliesToAll: false };
  const except = { ...listed, appliesToAll: true };
  const all = { treatmentIds: [], packageIds: [], appliesToAll: true };
  assert.deepEqual(
    [single(17n), single(3n), pack(3n), pack(17n)].map((item) => [
      voucherCovers(only, item),
      voucherCovers(except, item),
      voucherCovers(all, item),
    ]),
    [
      [true, false, true],
      [false, true, true],
      [true, false, true],
      [false, true, true],
    ],
  );
});
test("ID bigint dan kalender WIB tetap utuh di JSON dan CSV", () => {
  const date = wallTime(new Date("2026-04-01T18:00:00Z"));
  const actual = JSON.parse(
    JSON.stringify(
      {
        id: 9007199254740993n,
        birthDate: new Date("2000-02-29T00:00:00Z"),
        actualPrice: 10000,
        date,
      },
      jsonValue,
    ),
  );
  assert.deepEqual(actual, {
    id: "9007199254740993",
    birthDate: "2000-02-29",
    actualPrice: 10000,
    date: "2026-04-02T01:00:00.000+07:00",
  });
  assert.equal(
    JSON.parse(JSON.stringify({ date: new Date("2026-04-01T00:00:00Z") }, jsonValue)).date,
    "2026-04-01",
  );
  assert.equal(csvCell('=1+"2"'), '"\'=1+""2"""');
});
test("login mendukung hash bcrypt lama dan menolak pemotongan password", async () => {
  const password = "password-admin-aman";
  const hash = await hashPassword(password);
  assert.match(hash, /^\$2b\$12\$/);
  assert.equal(await verifyPassword(password, hash), true);
  assert.equal(await verifyPassword(password, hash.replace("$2b$", "$2y$")), true);
  assert.equal(await verifyPassword("salah", hash), false);
  assert.equal(await verifyPassword(password, "plaintext"), false);
  await assert.rejects(() => hashPassword("é".repeat(37)));
});
