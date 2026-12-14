import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cartTotals, type CartLine } from "./cart";
import type { MenuItem } from "./pricing";
import { estimateVoucherDiscount, shortVoucherCode, type AppliedVoucher } from "./voucher";

const line = (refId: string, price: number, type: MenuItem["type"] = "SINGLE"): CartLine => ({
  key: refId,
  price,
  staffId: "1",
  item: { key: refId, type, refId, title: refId, group: "1", priceType: "Fixed", prices: [price] },
});

const voucher: AppliedVoucher = {
  id: "9",
  name: "Voucher Ulang Tahun",
  code: "3f2a9c1b-1111-4000-8000-000000000000",
  discountType: "PERCENTAGE",
  discountValue: 10,
  minimumTransaction: 50000,
  appliesToAll: true,
  treatmentIds: [],
  packageIds: [],
  expiresAt: "2026-12-08T00:00:00.000+07:00",
};

const designCart = [line("10", 55000), line("11", 125000), line("12", 150000)];

describe("estimateVoucherDiscount (sama dengan voucherDiscount backend)", () => {
  it("contoh desain: 10% dari Rp 330.000 = Rp 33.000", () => {
    assert.deepEqual(estimateVoucherDiscount(designCart, voucher), { ok: true, discount: 33000 });
    const totals = cartTotals({ lines: designCart, voucher });
    assert.equal(totals.total, 297000);
  });

  it("persen dibulatkan ke bawah per sen", () => {
    const result = estimateVoucherDiscount([line("1", 33333)], {
      ...voucher,
      discountValue: 15,
      minimumTransaction: 0,
    });
    assert.deepEqual(result, { ok: true, discount: 4999.95 });
  });

  it("nominal dibatasi total item yang berlaku", () => {
    const fixed = {
      ...voucher,
      discountType: "FIXED_AMOUNT" as const,
      discountValue: 100000,
      minimumTransaction: 0,
      appliesToAll: false,
      treatmentIds: ["10"],
    };
    assert.deepEqual(estimateVoucherDiscount(designCart, fixed), { ok: true, discount: 55000 });
  });

  it("minimal transaksi belum terpenuhi → tidak ada diskon", () => {
    const result = estimateVoucherDiscount([line("1", 25000)], voucher);
    assert.equal(result.ok, false);
    assert.ok(!result.ok && result.minimumMissing);
    assert.equal(cartTotals({ lines: [line("1", 25000)], voucher }).total, 25000);
  });

  it("tidak ada item yang berlaku", () => {
    const result = estimateVoucherDiscount(designCart, {
      ...voucher,
      appliesToAll: false,
      packageIds: ["5"],
    });
    assert.ok(!result.ok && !result.minimumMissing);
  });

  it("semua menu kecuali yang tercantum (smoothing tidak ikut diskon)", () => {
    const birthday = {
      ...voucher,
      discountValue: 20,
      minimumTransaction: 0,
      treatmentIds: ["17"],
      packageIds: ["3"],
    };
    const smoothing = line("17", 600000);
    const creambath = line("10", 55000);
    assert.deepEqual(estimateVoucherDiscount([smoothing, creambath], birthday), {
      ok: true,
      discount: 11000,
    });
    const alone = estimateVoucherDiscount([smoothing], birthday);
    assert.ok(!alone.ok && !alone.minimumMissing);
    // ID paket dan menu satuan punya urutan sendiri, jadi tidak boleh tertukar.
    assert.deepEqual(estimateVoucherDiscount([line("3", 50000)], birthday), {
      ok: true,
      discount: 10000,
    });
    assert.equal(estimateVoucherDiscount([line("3", 50000, "PACKAGE")], birthday).ok, false);
  });

  it("kode pendek", () => {
    assert.equal(shortVoucherCode(voucher.code), "3F2A9C1B");
  });
});
