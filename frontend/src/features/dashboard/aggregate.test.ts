import assert from "node:assert/strict";
import { test } from "node:test";
import {
  categoryRows,
  commissionRatio,
  formatCompactRupiah,
  formatPercent,
  granularityOptions,
  netAfterCommission,
  paymentSlices,
  periodRows,
  readGranularity,
  recapGranularity,
  resolveGranularity,
  topMenus,
  trendSeries,
  type TrendPoint,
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
  assert.equal(
    points.some((p) => p.partial),
    false,
  );
});

/** Laporan harian sintetis: omzet = nomor hari × 10.000, satu transaksi per hari. */
function dailyReport(from: string, to: string) {
  const days: string[] = [];
  for (let d = new Date(`${from}T00:00:00Z`); d <= new Date(`${to}T00:00:00Z`);) {
    days.push(d.toISOString().slice(0, 10));
    d = new Date(d.getTime() + 86400000);
  }
  return {
    from,
    to,
    previousFrom: from,
    previousDaily: [],
    daily: days.map((tanggal, i) => ({
      tanggal,
      totalTransaksi: "1",
      jumlahStylist: "1",
      totalOmzet: (i + 1) * 10_000,
      rataRataTiket: (i + 1) * 10_000,
    })),
  };
}

test("mingguan: minggu ISO Senin–Minggu, ember tepi ditandai tidak penuh, total sama dengan harian", () => {
  // Rab 4 Nov – Sen 23 Nov 2026
  const report = dailyReport("2026-11-04", "2026-11-23");
  const daily = trendSeries(report, "day").points;
  const { granularity, points } = trendSeries(report, "week");
  assert.equal(granularity, "week");
  assert.deepEqual(
    points.map((p) => [p.key, p.label, p.from, p.to, p.partial, p.transaksi]),
    [
      ["2026-11-02", "Mg 4 Nov", "2026-11-04", "2026-11-08", true, 5],
      ["2026-11-09", "Mg 9 Nov", "2026-11-09", "2026-11-15", false, 7],
      ["2026-11-16", "Mg 16 Nov", "2026-11-16", "2026-11-22", false, 7],
      ["2026-11-23", "Mg 23 Nov", "2026-11-23", "2026-11-23", true, 1],
    ],
  );
  assert.equal(points[1].title, "9–15 Nov 2026");
  const sum = (list: TrendPoint[]) => list.reduce((total, p) => total + p.omzet, 0);
  assert.equal(sum(points), sum(daily));
});

test("minggu yang melewati pergantian tahun tetap satu ember", () => {
  // Sen 28 Des 2026 – Min 3 Jan 2027 = minggu ISO 2026-W53
  const { points } = trendSeries(dailyReport("2026-12-21", "2027-01-10"), "week");
  assert.deepEqual(
    points.map((p) => [p.key, p.transaksi, p.partial]),
    [
      ["2026-12-21", 7, false],
      ["2026-12-28", 7, false],
      ["2027-01-04", 7, false],
    ],
  );
  assert.equal(points[1].title, "28 Des 2026 – 3 Jan 2027");
});

test("pilihan granularitas mengikuti panjang rentang", () => {
  const enabled = (from: string, to: string) =>
    granularityOptions({ from, to })
      .filter((o) => !o.disabledReason)
      .map((o) => o.value);
  // 3 hari dalam satu minggu dan satu bulan: hanya harian.
  assert.deepEqual(enabled("2026-11-02", "2026-11-04"), ["day"]);
  // Sab–Sen menyentuh 2 minggu ISO.
  assert.deepEqual(enabled("2026-11-07", "2026-11-09"), ["day", "week"]);
  assert.deepEqual(enabled("2026-10-01", "2026-11-30"), ["day", "week", "month"]);
  // Lebih dari 92 hari: harian tidak tersedia.
  assert.deepEqual(enabled("2026-01-01", "2026-12-07"), ["week", "month"]);
});

test("pilihan yang tidak tersedia kembali ke bawaan", () => {
  assert.equal(resolveGranularity({ from: "2026-01-01", to: "2026-12-07" }, "day"), "month");
  assert.equal(resolveGranularity({ from: "2026-01-01", to: "2026-12-07" }, "week"), "week");
  assert.equal(resolveGranularity({ from: "2026-11-02", to: "2026-11-04" }, "month"), "day");
  assert.equal(resolveGranularity({ from: "2026-11-02", to: "2026-11-04" }, null), "day");
  assert.equal(recapGranularity("day"), "week");
  assert.equal(recapGranularity("month"), "month");
});

test("granularitas dibaca dari ?tren=", () => {
  assert.equal(readGranularity(new URLSearchParams("tren=mingguan")), "week");
  assert.equal(readGranularity(new URLSearchParams("tren=bulanan")), "month");
  assert.equal(readGranularity(new URLSearchParams("tren=tahunan")), null);
  assert.equal(readGranularity(new URLSearchParams("")), null);
});

test("rekap per periode: rata-rata, total, dan aturan pertumbuhan", () => {
  const point = (key: string, omzet: number, transaksi: number, partial = false): TrendPoint => ({
    key,
    label: key,
    title: key,
    from: key,
    to: key,
    partial,
    omzet,
    transaksi,
    previous: null,
    weekend: false,
  });
  const { rows, total } = periodRows([
    point("a", 100_000, 2, true),
    point("b", 400_000, 4),
    point("c", 0, 0),
    point("d", 300_000, 3),
    point("e", 330_000, 3),
    point("f", 50_000, 1, true),
  ]);
  assert.deepEqual(
    rows.map((r) => [r.key, r.average, r.growth]),
    [
      ["a", 50_000, null], // baris pertama
      ["b", 100_000, null], // sebelumnya tidak penuh
      ["c", 0, -100],
      ["d", 100_000, null], // omzet sebelumnya 0
      ["e", 110_000, 10],
      ["f", 50_000, null], // baris ini tidak penuh
    ],
  );
  assert.deepEqual(total, { transaksi: 13, omzet: 1_180_000, average: 90_769 });
});

test("pendapatan setelah komisi dan rasio komisi terhadap omzet kotor", () => {
  assert.equal(netAfterCommission({ omzet: 35_119_000, komisi: 3_108_900 }), 32_010_100);
  // Omzet kotor = jumlah omzet dikerjakan stylist (sebelum diskon voucher).
  const ratio = commissionRatio(3_108_900, [{ omzet: 20_000_000 }, { omzet: 16_000_000 }]);
  assert.equal(formatPercent(ratio ?? 0), "8,6%");
  assert.equal(commissionRatio(0, []), null);
});

test("porsi metode bayar menurut omzet, plus porsi transaksi, label Indonesia", () => {
  const slices = paymentSlices([
    { metode: "QRIS", transaksi: 181, omzet: 11_450_000 },
    { metode: "CASH", transaksi: 320, omzet: 20_251_000 },
    { metode: "TRANSFER", transaksi: 47, omzet: 3_418_000 },
  ]);
  assert.deepEqual(
    slices.map((s) => [s.label, formatPercent(s.percent), Math.round(s.transaksiPercent)]),
    [
      ["Tunai", "57,7%", 58],
      ["QRIS", "32,6%", 33],
      ["Transfer", "9,7%", 9],
    ],
  );
});

test("metode bayar tanpa transaksi tetap tampil 0, metode lain di akhir", () => {
  const slices = paymentSlices([
    { metode: "EDC", transaksi: 1, omzet: 50_000 },
    { metode: "CASH", transaksi: 3, omzet: 150_000 },
  ]);
  assert.deepEqual(
    slices.map((s) => [s.metode, s.omzet, s.percent]),
    [
      ["CASH", 150_000, 75],
      ["QRIS", 0, 0],
      ["TRANSFER", 0, 0],
      ["EDC", 50_000, 25],
    ],
  );
  assert.deepEqual(
    paymentSlices([]).map((s) => s.percent),
    [0, 0, 0],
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
