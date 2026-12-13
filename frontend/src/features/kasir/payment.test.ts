import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cartReducer, emptyCart, type CartState } from "./cart";
import { buildSalePayload, changeDue, newRequestKey, quickAmounts } from "./payment";
import type { MenuItem } from "./pricing";
import { customer } from "./test-fixtures";

const menu = (over: Partial<MenuItem>): MenuItem => ({
  key: "t-1",
  type: "SINGLE",
  refId: "1",
  title: "Menu",
  group: "1",
  priceType: "Fixed",
  prices: [25000],
  ...over,
});

const cart: CartState = {
  customer,
  source: "Reservasi WhatsApp",
  voucher: null,
  appointment: null,
  lines: [
    {
      key: "a",
      item: menu({ refId: "10", priceType: "Option", prices: [50000, 55000] }),
      price: 55000,
      staffId: "2",
    },
    { key: "b", item: menu({ refId: "11" }), price: 25000, staffId: "1" },
    {
      key: "c",
      item: menu({ type: "PACKAGE", refId: "5", prices: [150000] }),
      price: 150000,
      staffId: "3",
    },
  ],
};

describe("buildSalePayload", () => {
  it("menyusun item per stylist dan header staf utama", () => {
    const payload = buildSalePayload(cart, "CASH", true, "key");
    assert.equal(payload.customerId, customer.id);
    assert.equal(payload.employeeId, "2");
    assert.equal(payload.verified, false);
    assert.equal(payload.notes, "Sumber: Reservasi WhatsApp");
    assert.deepEqual(payload.items, [
      { treatmentType: "SINGLE", treatmentId: "10", employeeId: "2", price: 55000 },
      { treatmentType: "SINGLE", treatmentId: "11", employeeId: "1", price: 25000 },
      { treatmentType: "PACKAGE", treatmentPackageId: "5", employeeId: "3", price: 150000 },
    ]);
  });

  it("QRIS/Transfer membawa status verifikasi", () => {
    assert.equal(buildSalePayload(cart, "QRIS", true, "key").verified, true);
  });

  it("menyertakan voucherId hanya bila voucher memenuhi syarat", () => {
    const voucher = {
      id: "9",
      name: "Voucher Ulang Tahun",
      code: "x",
      discountType: "PERCENTAGE" as const,
      discountValue: 10,
      minimumTransaction: 50000,
      appliesToAll: true,
      treatmentIds: [],
      packageIds: [],
      expiresAt: "2026-12-08T00:00:00.000+07:00",
    };
    assert.equal(buildSalePayload({ ...cart, voucher }, "CASH", false, "k").voucherId, "9");
    const small = { ...cart, voucher, lines: [cart.lines[1]] };
    assert.equal(buildSalePayload(small, "CASH", false, "k").voucherId, undefined);
  });

  it("menautkan reservasi yang dilayani", () => {
    const appointment = { id: "12", code: "RSV-0012", customerName: "Zahra", time: "10:00" };
    assert.equal(buildSalePayload(cart, "CASH", false, "key").appointmentId, undefined);
    assert.equal(
      buildSalePayload({ ...cart, appointment }, "CASH", false, "key").appointmentId,
      "12",
    );
  });

  it("isian reservasi mengganti pesanan dan tidak menimpa member dengan Pelanggan Umum", () => {
    const general = { ...customer, id: "2", name: "Pelanggan Umum" };
    const loaded = cartReducer(
      { ...emptyCart, customer },
      {
        type: "loadAppointment",
        appointment: { id: "12", code: "RSV-0012", customerName: "Zahra", time: "10:00" },
        source: "Formulir Web",
        lines: [{ item: menu({ refId: "10" }), price: 25000, staffId: "3" }],
      },
    );
    assert.equal(loaded.lines.length, 1);
    assert.match(loaded.lines[0].key, /^line-/);
    assert.equal(loaded.source, "Formulir Web");
    assert.equal(
      cartReducer(loaded, { type: "fallbackCustomer", customer: general }).customer,
      customer,
    );
    assert.equal(
      cartReducer(emptyCart, { type: "fallbackCustomer", customer: general }).customer,
      general,
    );
    assert.equal(cartReducer(loaded, { type: "detachAppointment" }).appointment, null);
    assert.equal(cartReducer(loaded, { type: "reset", customer: general }).appointment, null);
  });

  it("menolak item tanpa stylist", () => {
    const incomplete = { ...cart, lines: [{ ...cart.lines[0], staffId: null }] };
    assert.throws(() => buildSalePayload(incomplete, "CASH", false, "key"));
  });
});

describe("quickAmounts", () => {
  it("contoh desain: tagihan Rp 297.000", () => {
    assert.deepEqual(quickAmounts(297000), [297000, 300000, 350000, 400000]);
  });
  it("tagihan Rp 330.000", () => {
    assert.deepEqual(quickAmounts(330000), [330000, 350000, 400000, 500000]);
  });
  it("tagihan kecil memakai pecahan Rp 10.000", () => {
    assert.deepEqual(quickAmounts(7000), [7000, 10000, 50000, 100000]);
  });
  it("tagihan bulat tidak menggandakan uang pas", () => {
    assert.deepEqual(quickAmounts(100000), [100000, 150000, 200000, 300000]);
  });
});

describe("changeDue & newRequestKey", () => {
  it("menghitung kembalian", () => {
    assert.equal(changeDue(330000, 350000), 20000);
    assert.equal(changeDue(330000, 300000), -30000);
    assert.equal(changeDue(330000, null), null);
  });
  it("membuat UUID v4", () => {
    assert.match(
      newRequestKey(),
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });
});
