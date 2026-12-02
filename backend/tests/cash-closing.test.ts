import { test } from "node:test";
import assert from "node:assert/strict";
import {
  cashClosingSchema,
  cashClosingUpdateSchema,
  denominationTotal,
} from "../src/lib/validation.js";

const values = { openingCashMode: "MANUAL", openingCash: 200000, actualCash: 815000 };
const base = { date: "2026-12-03", ...values };
const issue = (patch: Record<string, unknown>) =>
  cashClosingSchema.safeParse({ ...base, ...patch }).error?.issues[0];

test("tutup kasir: modal awal manual wajib, otomatis boleh tanpa nominal", () => {
  const parsed = cashClosingSchema.parse(base);
  assert.equal(parsed.cashOut, 0);
  assert.equal(parsed.qrisChecked, false);
  assert.equal(issue({ openingCash: undefined })?.message, "Isi modal awal.");
  assert.equal(issue({ openingCashMode: "AUTO", openingCash: undefined }), undefined);
  assert.ok(issue({ openingCashMode: "OTOMATIS" }));
});

test("tutup kasir: kas keluar wajib keterangan", () => {
  assert.equal(issue({ cashOut: 20000 })?.message, "Isi keterangan kas keluar.");
  assert.deepEqual(issue({ cashOut: 20000 })?.path, ["cashOutNote"]);
  assert.equal(issue({ cashOut: 20000, cashOutNote: "  " })?.message, "Isi keterangan kas keluar.");
  assert.equal(issue({ cashOut: 20000, cashOutNote: "Beli sabun" }), undefined);
  assert.ok(issue({ cashOut: -1 }));
});

test("tutup kasir: jumlah pecahan harus sama dengan uang di laci", () => {
  const denominations = { counts: { "100000": 8, "10000": 1, "5000": 1 }, coins: 0 };
  assert.equal(denominationTotal({ counts: { "100000": 8, "10000": 1 }, coins: 5000 }), 815000);
  assert.equal(issue({ denominations }), undefined);
  assert.equal(
    issue({ denominations: { ...denominations, coins: 500 } })?.message,
    "Jumlah pecahan tidak sama dengan uang di laci.",
  );
  assert.ok(
    issue({ denominations: { counts: { "75000": 1 }, coins: 0 } }),
    "pecahan tidak dikenal",
  );
});

test("koreksi tutup kasir tidak bisa mengganti tanggal", () => {
  assert.equal(cashClosingUpdateSchema.safeParse(values).success, true);
  assert.equal(cashClosingUpdateSchema.safeParse(base).success, false);
});
