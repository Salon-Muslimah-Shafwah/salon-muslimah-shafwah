import assert from "node:assert/strict";
import { test } from "node:test";
import {
  categoryRows,
  formatCompactRupiah,
  formatPercent,
  paymentSlices,
  topMenus,
  trendSeries,
} from "./aggregate";

const base = {
  from: "2026-10-01",
  to: "2026-10-04",
  previousFrom: "2026-09-27",
  daily: [
    {
      tanggal: "2026-10-01",
      totalTransaksi: "3",
      jumlahStylist: "2",
      totalOmzet: 300_000,
      rataRataTiket: 100_000,
    },
    {
      tanggal: "2026-10-03",
      totalTransaksi: "5",
      jumlahStylist: "3",
      totalOmzet: 600_000,
      rataRataTiket: 120_000,
    },
  ],
  previousDaily: [{ tanggal: "2026-09-28", totalOmzet: 250_000, totalTransaksi: 2 }],
};

test("tren harian mengisi hari kosong dengan 0 dan menyejajarkan periode lalu", () => {
  const { granularity, points } = trendSeries(base);
  assert.equal(granularity, "day");
  assert.deepEqual(
    points.map((p) => [p.key, p.omzet, p.transaksi, p.previous, p.weekend]),
    [
      ["2026-10-01", 300_000, 3, 0, false],
      ["2026-10-02", 0, 0, 250_000, false],
      ["2026-10-03", 600_000, 5, 0, true],
      ["2026-10-04", 0, 0, 0, true],
    ],
  );
  assert.equal(points[2].title, "Sab, 3 Okt");
});

test("rentang lebih dari 3 bulan dikelompokkan per bulan", () => {
  const { granularity, points } = trendSeries({ ...base, from: "2026-06-01", to: "2026-10-31" });
  assert.equal(granularity, "month");
  assert.equal(points.length, 5);
  assert.equal(points.at(-1)?.omzet, 900_000);
  assert.equal(points.at(-1)?.transaksi, 8);
  assert.equal(points.at(-1)?.title, "Oktober 2026");
  assert.equal(points[0].previous, null);
});

test("porsi metode bayar dari jumlah transaksi dengan label Indonesia", () => {
  const slices = paymentSlices([
    { metode: "CASH", transaksi: 320, omzet: 1 },
    { metode: "QRIS", transaksi: 181, omzet: 1 },
    { metode: "TRANSFER", transaksi: 47, omzet: 1 },
  ]);
  assert.deepEqual(
    slices.map((s) => [s.label, Math.round(s.percent)]),
    [
      ["Tunai", 58],
      ["QRIS", 33],
      ["Transfer", 9],
    ],
  );
});

test("menu terlaris diurutkan dari jumlah dikerjakan", () => {
  const menus = topMenus(
    [
      { id: "1", title: "Creambath A", totalPekerjaan: "27", totalHarga: 1_750_000 },
      { id: "2", title: "Cuci Blow Dry", totalPekerjaan: "77", totalHarga: 1_925_000 },
      { id: "3", title: "Cuci", totalPekerjaan: "36", totalHarga: 540_000 },
    ],
    2,
  );
  assert.deepEqual(
    menus.map((m) => [m.title, m.count]),
    [
      ["Cuci Blow Dry", 77],
      ["Cuci", 36],
    ],
  );
});

test("kategori memakai nama pendek dan porsi omzet", () => {
  const rows = categoryRows([
    { kategori: "Perawatan Rambut", item: 10, omzet: 750 },
    { kategori: "Paket", item: 1, omzet: 250 },
  ]);
  assert.deepEqual(
    rows.map((r) => [r.label, r.percent]),
    [
      ["Rambut", 75],
      ["Paket", 25],
    ],
  );
});

test("format persen dan rupiah ringkas", () => {
  assert.equal(formatPercent(8.345), "8,3%");
  assert.equal(formatCompactRupiah(35_126_000), "Rp 35,1 jt");
  assert.equal(formatCompactRupiah(850_000), "Rp 850 rb");
  assert.equal(formatCompactRupiah(0), "Rp 0");
});
