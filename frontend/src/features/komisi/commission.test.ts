import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { CommissionCategory, CommissionItem } from "@/types/api";
import {
  categoryTarif,
  commissionTotals,
  firstReviewStylist,
  itemTime,
  reviewItems,
  shareOf,
  slipRows,
  stylistCategories,
  tarifLabel,
} from "./commission";

const row = (patch: Partial<CommissionCategory>): CommissionCategory => ({
  staffId: "2",
  kategori: "Perawatan Rambut",
  review: false,
  tarifMin: 10,
  tarifMax: 10,
  item: 1,
  omzet: 100000,
  komisi: 10000,
  ...patch,
});

describe("rekap komisi", () => {
  it("menulis tarif tunggal, rentang, paket sementara, dan item ditahan", () => {
    assert.equal(tarifLabel(10, 10), "10%");
    assert.equal(tarifLabel(5, 10), "5–10%");
    assert.equal(tarifLabel(null, null), "—");
    assert.equal(categoryTarif(row({ kategori: "Paket" })), "10% (sementara)");
    assert.equal(categoryTarif(row({ review: true, tarifMin: null, tarifMax: null })), "ditahan");
  });

  it("menjumlah ringkasan stylist", () => {
    assert.deepEqual(
      commissionTotals([
        { item: 2, omzet: 150000, komisi: 15000, perluReview: 0 },
        { item: 3, omzet: 50000, komisi: 2500, perluReview: 1 },
      ]),
      { item: 5, omzet: 200000, komisi: 17500, perluReview: 1 },
    );
  });

  it("memilih rincian satu stylist dengan baris perlu review di akhir", () => {
    const rows = stylistCategories(
      [
        row({ kategori: "Perlu review", review: true, omzet: 900000, komisi: 0 }),
        row({ kategori: "Perawatan Badan", omzet: 50000 }),
        row({ staffId: "3", kategori: "Perawatan Rambut" }),
        row({ kategori: "Perawatan Rambut", omzet: 200000 }),
      ],
      "2",
    );
    assert.deepEqual(
      rows.map((r) => r.kategori),
      ["Perawatan Rambut", "Perawatan Badan", "Perlu review"],
    );
  });

  it("menyusun baris slip dan format kecil lain", () => {
    assert.deepEqual(
      slipRows([
        row({ tarifMin: 5, tarifMax: 10, kategori: "Perawatan Facial Acne" }),
        row({ kategori: "Paket" }),
        row({ review: true, kategori: "Perlu review", item: 2, komisi: 0 }),
      ]).map((r) => r.label),
      ["Facial Acne (5–10%)", "Paket (10%, sementara)", "Perlu review (2 item, ditahan)"],
    );
    assert.equal(itemTime("2026-10-31T20:47:27"), "20.47");
    assert.equal(shareOf(3108900, 35126000), "8,9%");
    assert.equal(shareOf(1, 0), "0%");
  });
});

const item = (id: string, persen: number | null): CommissionItem => ({
  id,
  transaksiId: id,
  tanggal: "2026-10-01T10:00:00",
  staffId: "2",
  stylist: "Eli",
  menu: "Creambath B",
  kategori: "Perawatan Rambut",
  harga: 55000,
  persen,
  komisi: persen === null ? 0 : Math.round((55000 * persen) / 100),
});

describe("reviewItems", () => {
  it("hanya menyisakan item tanpa tarif", () => {
    const rows = [item("1", 10), item("2", null), item("3", 0), item("4", null)];
    assert.deepEqual(
      reviewItems(rows).map((row) => row.id),
      ["2", "4"],
    );
  });
});

describe("firstReviewStylist", () => {
  const stylists = [
    { id: "1", perluReview: 0 },
    { id: "2", perluReview: 3 },
    { id: "3", perluReview: 5 },
  ];

  it("tetap di stylist terpilih bila ia punya item perlu review", () => {
    assert.equal(firstReviewStylist(stylists, "2"), "2");
  });

  it("pindah ke stylist dengan item perlu review terbanyak", () => {
    assert.equal(firstReviewStylist(stylists, "1"), "3");
    assert.equal(firstReviewStylist(stylists, null), "3");
  });

  it("null bila tidak ada item perlu review", () => {
    assert.equal(firstReviewStylist([{ id: "1", perluReview: 0 }], null), null);
  });
});
