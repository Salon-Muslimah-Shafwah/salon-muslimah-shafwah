import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { saleCommissions } from "./commission";
import { sampleSale } from "./test-fixtures";

describe("saleCommissions", () => {
  it("R-01/R-03: tarif per menu, per item (contoh desain)", () => {
    const lines = saleCommissions(sampleSale());
    assert.deepEqual(
      lines.map((line) => [line.staffName, line.amount, line.percent]),
      [
        ["Eli", 5500, 10],
        ["Ningsih", 6250, 5],
        ["Yuni", 15000, 10],
      ],
    );
  });

  it("R-04: diskon voucher tidak mengurangi komisi", () => {
    const lines = saleCommissions(
      sampleSale({ voucherDiscountAmount: 33000, actualPrice: 297000 }),
    );
    assert.equal(
      lines.reduce((sum, line) => sum + line.amount, 0),
      26750,
    );
  });

  it("R-02: paket tanpa tarif lengkap ditahan untuk review", () => {
    const base = sampleSale();
    const sale = sampleSale({
      items: [
        {
          ...base.items[0],
          price: 185000,
          treatmentType: "PACKAGE",
          treatmentId: null,
          treatment: null,
          treatmentPackageId: "2",
          commissionPercent: null,
          package: {
            id: "2",
            title: "Paket Shafwah 2",
            active: true,
            price: 185000,
            categoryId: null,
          },
        },
      ],
    });
    const [line] = saleCommissions(sale);
    assert.equal(line.amount, 0);
    assert.equal(line.needsReview, true);
  });

  it("R-02: paket memakai tarif yang tersimpan di item", () => {
    const base = sampleSale();
    const sale = sampleSale({
      items: [
        {
          ...base.items[0],
          price: 200000,
          treatmentType: "PACKAGE",
          treatmentId: null,
          treatment: null,
          treatmentPackageId: "3",
          commissionPercent: 12,
          package: {
            id: "3",
            title: "Paket Hair 1",
            active: true,
            price: 200000,
            categoryId: null,
          },
        },
      ],
    });
    const [line] = saleCommissions(sale);
    assert.equal(line.percent, 12);
    assert.equal(line.amount, 24000);
    assert.equal(line.needsReview, false);
  });

  it("R-05: komisi belum diatur → Rp 0 dan perlu review", () => {
    const base = sampleSale();
    const sale = sampleSale({
      items: [
        {
          ...base.items[0],
          commissionPercent: null,
          treatment: { ...base.items[0].treatment!, staffCommissionValue: null },
        },
      ],
    });
    const [line] = saleCommissions(sale);
    assert.equal(line.amount, 0);
    assert.equal(line.needsReview, true);
  });

  it("tarif yang dikunci saat transaksi menang atas tarif menu sekarang", () => {
    const base = sampleSale();
    const sale = sampleSale({
      items: [
        {
          ...base.items[0],
          commissionPercent: 15,
          treatment: { ...base.items[0].treatment!, staffCommissionValue: 10 },
        },
      ],
    });
    const [line] = saleCommissions(sale);
    assert.equal(line.percent, 15);
    assert.equal(line.amount, 8250);
    assert.equal(line.needsReview, false);
  });

  it("transaksi lama tanpa tarif tersimpan ikut tarif menu sekarang", () => {
    const base = sampleSale();
    const sale = sampleSale({ items: [{ ...base.items[0], commissionPercent: null }] });
    const [line] = saleCommissions(sale);
    assert.equal(line.percent, 10);
    assert.equal(line.amount, 5500);
  });
});
