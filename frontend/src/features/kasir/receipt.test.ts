import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildReceiptLines, RECEIPT_WIDTH, receiptNumber } from "./receipt";
import { sampleSale } from "./test-fixtures";

describe("buildReceiptLines", () => {
  it("struk tunai: maksimal 32 karakter, total dan kembalian benar", () => {
    const lines = buildReceiptLines(sampleSale(), { received: 350000, cashier: "Admin Demo" });
    for (const line of lines) assert.ok(line.length <= RECEIPT_WIDTH, `terlalu panjang: "${line}"`);
    assert.ok(lines.includes("No  : TRX-20261201-0042"));
    assert.ok(lines.includes("Tgl : 01/12/2026 14.32"));
    assert.ok(lines.includes("Creambath B               55.000"));
    assert.ok(lines.includes("  Stylist: Eli"));
    assert.ok(lines.includes("TOTAL                    330.000"));
    assert.ok(lines.includes("Tunai                    350.000"));
    assert.ok(lines.includes("Kembali                   20.000"));
  });

  it("voucher dan QRIS", () => {
    const sale = sampleSale({
      paymentMethod: "QRIS",
      actualPrice: 297000,
      voucherDiscountAmount: 33000,
      usedVouchers: [
        {
          id: "1",
          code: "3f2a9c1b-0000-4000-8000-000000000000",
          snapshotName: "Voucher Ulang Tahun",
        },
      ],
    });
    const lines = buildReceiptLines(sale, { received: null, cashier: "Admin" });
    assert.ok(lines.includes("Voucher Ulang Tahun      -33.000"));
    assert.ok(lines.includes("TOTAL                    297.000"));
    assert.ok(lines.includes("Bayar                       QRIS"));
    assert.ok(!lines.some((line) => line.startsWith("Kembali")));
  });

  it("judul menu panjang dibungkus tanpa melebihi lebar", () => {
    const base = sampleSale();
    const sale = sampleSale({
      items: [
        {
          ...base.items[0],
          price: 395000,
          treatment: {
            ...base.items[0].treatment!,
            title: "Smoothing (Offer Tebal, Panjang + 100)",
          },
        },
      ],
    });
    const lines = buildReceiptLines(sale, { received: 400000, cashier: "Admin" });
    for (const line of lines) assert.ok(line.length <= RECEIPT_WIDTH, `terlalu panjang: "${line}"`);
    assert.ok(lines.some((line) => line.startsWith("Smoothing") && line.endsWith("395.000")));
  });

  it("nomor struk", () => {
    assert.equal(
      receiptNumber({ id: "7", date: "2026-11-30T09:05:00.000+07:00" }),
      "TRX-20261130-0007",
    );
  });
});
