import { test } from "node:test";
import assert from "node:assert/strict";
import {
  defaultInsightConfig,
  evaluateInsights,
  fill,
  implementedRules,
  insights,
  type InsightConfig,
  type InsightMetrics,
} from "../src/services/insights.js";
import { previousPeriod } from "../src/services/reports.js";
import type { Actor } from "../src/lib/rules.js";
import { summarizeSegments, type Segment } from "../src/services/rfm.js";

/** 30 hari Oktober 2026 dengan omzet datar, tanpa satu pun aturan terpicu kecuali yang diatur. */
function metrics(overrides: Partial<InsightMetrics> = {}): InsightMetrics {
  const daily = Array.from({ length: 30 }, (_, i) => ({
    date: `2026-10-${String(i + 2).padStart(2, "0")}`,
    omzet: 1_000_000,
  }));
  return {
    end: "2026-10-31",
    today: "2026-12-02",
    windowDays: 30,
    daily,
    revenue: { current: 30_000_000, previous: 30_000_000 },
    topTreatments: [],
    categories: [],
    staff: [],
    items: { total: 100, packages: 10, topPackage: "Paket Shafwah 2" },
    payments: { total: 100, cash: 50 },
    upcomingBirthdays: 0,
    segments: null,
    commission: { current: null, previous: null },
    forecast: null,
    ...overrides,
  };
}
const ids = (m: InsightMetrics) => evaluateInsights(m).items.map((i) => i.id);

test("data kurang dari 14 hari bertransaksi tidak menghasilkan insight", () => {
  const result = evaluateInsights(metrics({ daily: metrics().daily.slice(-13) }));
  assert.equal(result.insufficientData, true);
  assert.deepEqual(result.items, []);
});

test("INS-02 tren omzet: naik info, turun peringatan, stabil info", () => {
  const up = evaluateInsights(metrics({ revenue: { current: 35_126_000, previous: 32_400_000 } }));
  assert.equal(up.items[0].headline, "Omzet naik 8,4%");
  assert.equal(up.items[0].level, "info");
  assert.match(up.items[0].message, /^Omzet 30 hari terakhir Rp 35\.126\.000 atau \+8,4%/);
  const down = evaluateInsights(metrics({ revenue: { current: 90, previous: 100 } }));
  assert.equal(down.items[0].level, "peringatan");
  assert.equal(down.items[0].headline, "Omzet turun 10%");
  assert.equal(evaluateInsights(metrics()).items[0].headline, "Omzet stabil");
  assert.deepEqual(ids(metrics({ revenue: { current: 1, previous: 0 } })), []);
});

test("INS-03 akhir pekan terpicu pada rasio 1,3", () => {
  const busyWeekend = (ratio: number) =>
    metrics().daily.map((d) => {
      const weekday = new Date(`${d.date}T00:00:00Z`).getUTCDay();
      return { ...d, omzet: [0, 6].includes(weekday) ? 1_000_000 * ratio : 1_000_000 };
    });
  const hit = evaluateInsights(metrics({ daily: busyWeekend(1.5) })).items.find(
    (i) => i.id === "INS-03",
  );
  assert.equal(hit?.headline, "Akhir pekan ±50% lebih ramai");
  assert.equal(hit?.level, "peluang");
  assert.ok(!ids(metrics({ daily: busyWeekend(1.29) })).includes("INS-03"));
});

test("INS-04 pergeseran kategori butuh 20 item pembanding dan ±15%", () => {
  const result = evaluateInsights(
    metrics({
      categories: [
        { name: "Perawatan Badan", omzet: 117, previousOmzet: 100, previousItems: 20 },
        { name: "Perawatan Facial Acne", omzet: 80, previousOmzet: 100, previousItems: 25 },
        { name: "Paket", omzet: 200, previousOmzet: 100, previousItems: 19 },
        { name: "Perawatan Rambut", omzet: 110, previousOmzet: 100, previousItems: 400 },
      ],
    }),
  );
  const shifts = result.items.filter((i) => i.id === "INS-04");
  assert.deepEqual(
    shifts.map((i) => [i.level, i.headline]),
    [
      ["peringatan", "Perawatan Facial Acne turun 20%"],
      ["peluang", "Perawatan Badan naik 17%"],
    ],
  );
});

test("INS-05 hanya stylist paling timpang dan butuh minimal 3 stylist", () => {
  const staff = [
    { name: "Eli", omzet: 130 },
    { name: "Dhiza", omzet: 100 },
    { name: "Ningsih", omzet: 60 },
    { name: "Yuni", omzet: 110 },
  ];
  const result = evaluateInsights(metrics({ staff })).items.filter((i) => i.id === "INS-05");
  assert.equal(result.length, 1);
  assert.equal(result[0].headline, "Ningsih 40% di bawah rata-rata");
  assert.match(result[0].message, /Pastikan bukan karena cuti atau jadwal\.$/);
  assert.ok(!ids(metrics({ staff: staff.slice(0, 2) })).includes("INS-05"));
});

test("INS-05 v1.3 tidak membandingkan pemilik (Prapti) dengan stylist", () => {
  const staff = [
    { name: "Eli", omzet: 100 },
    { name: "Dhiza", omzet: 100 },
    { name: "Yuni", omzet: 100 },
    { name: " prapti ", omzet: 10 },
  ];
  // Tanpa pengecualian Prapti jauh di bawah rata-rata; dengan pengecualian tim rata, tidak ada insight.
  assert.ok(!ids(metrics({ staff })).includes("INS-05"));
  // Rata-rata dihitung tanpa Prapti: 150/130/80 → rata-rata 120, Yuni 33% di bawah.
  const uneven = [
    { name: "Eli", omzet: 150 },
    { name: "Dhiza", omzet: 130 },
    { name: "Yuni", omzet: 80 },
    { name: "Prapti", omzet: 400 },
  ];
  const result = evaluateInsights(metrics({ staff: uneven })).items.filter(
    (i) => i.id === "INS-05",
  );
  assert.equal(result.length, 1);
  assert.equal(result[0].headline, "Yuni 33% di bawah rata-rata");
  // Setelah Prapti dikeluarkan hanya tersisa 2 stylist: di bawah minimal 3.
  assert.ok(!ids(metrics({ staff: [uneven[0], uneven[2], uneven[3]] })).includes("INS-05"));
});

test("INS-06 paket di bawah 5% item, INS-07 tunai minimal 60%", () => {
  const result = evaluateInsights(
    metrics({
      items: { total: 615, packages: 25, topPackage: "Paket Shafwah 2" },
      payments: { total: 100, cash: 60 },
    }),
  );
  const paket = result.items.find((i) => i.id === "INS-06");
  assert.equal(paket?.headline, "Paket baru 4,1% dari item terjual");
  assert.match(paket!.message, /Tawarkan Paket Shafwah 2/);
  assert.equal(result.items.find((i) => i.id === "INS-07")?.headline, "Tunai 60% dari transaksi");
  const none = ids(
    metrics({
      items: { total: 100, packages: 5, topPackage: "X" },
      payments: { total: 100, cash: 59 },
    }),
  );
  assert.ok(!none.includes("INS-06") && !none.includes("INS-07"));
});

test("INS-09 menandai hari anjlok dan mengabaikan hari berjalan", () => {
  const daily = metrics().daily.map((d, i) => ({ ...d, omzet: 1_000_000 + (i % 3) * 50_000 }));
  daily[20] = { ...daily[20], omzet: 100_000 };
  const hit = evaluateInsights(metrics({ daily })).items.find((i) => i.id === "INS-09");
  assert.equal(hit?.headline, "Omzet 22 Okt jauh di bawah biasanya");
  assert.match(hit!.message, /Kamis, 22 Oktober 2026 sebesar Rp 100\.000/);
  assert.ok(!ids(metrics({ daily, today: daily[20].date })).includes("INS-09"));
});

/** Ringkasan segmen dengan jumlah member dan belanja per segmen. */
function segments(spec: Partial<Record<Segment, [count: number, spend: number]>>) {
  return summarizeSegments(
    Object.entries(spec).flatMap(([segment, [count, spend]]) =>
      Array.from({ length: count }, () => ({
        segment: segment as Segment,
        monetary: spend / count,
      })),
    ),
  );
}

test("aturan v1.3 dimuat dan semua aturan berjalan", () => {
  assert.equal((defaultInsightConfig as unknown as { versi: string }).versi, "1.3-draft");
  assert.deepEqual(
    defaultInsightConfig.aturan.map((r) => r.id).filter((id) => !implementedRules().includes(id)),
    [],
  );
});

test("INS-10 At Risk minimal 5 member, INS-13 Potensial minimal 10 member", () => {
  const hit = evaluateInsights(
    metrics({ segments: segments({ "At Risk": [5, 500], Potensial: [10, 100] }) }),
  ).items;
  const atRisk = hit.find((i) => i.id === "INS-10");
  assert.equal(atRisk?.level, "peluang");
  assert.equal(atRisk?.headline, "5 member berisiko pergi");
  assert.match(atRisk!.message, /^5 member berstatus At Risk/);
  assert.equal(hit.find((i) => i.id === "INS-13")?.headline, "10 member masih jarang datang");
  const none = ids(metrics({ segments: segments({ "At Risk": [4, 400], Potensial: [9, 90] }) }));
  assert.ok(!none.includes("INS-10") && !none.includes("INS-13"));
  assert.ok(!ids(metrics()).some((id) => ["INS-10", "INS-13", "INS-14"].includes(id)));
});

test("INS-14 Champions menyumbang minimal 30% belanja member", () => {
  const hit = evaluateInsights(
    metrics({ segments: segments({ Champions: [49, 33_700], Loyal: [201, 66_300] }) }),
  ).items.find((i) => i.id === "INS-14");
  assert.equal(hit?.level, "info");
  assert.equal(hit?.headline, "Champions menyumbang 33,7% belanja member");
  assert.equal(
    hit?.message,
    "Member Champions (49 orang, 19,6% member) menyumbang 33,7% belanja member.",
  );
  const below = metrics({ segments: segments({ Champions: [10, 29], Loyal: [10, 71] }) });
  assert.ok(!ids(below).includes("INS-14"));
});

test("INS-12 rasio komisi naik lebih dari 1 poin dari rata-rata 3 bulan sebelumnya", () => {
  const hit = evaluateInsights(metrics({ commission: { current: 26.5, previous: 25.4 } }));
  const komisi = hit.items.find((i) => i.id === "INS-12");
  assert.equal(komisi?.level, "peringatan");
  assert.equal(komisi?.headline, "Komisi naik ke 26,5% dari omzet");
  assert.match(komisi!.message, /^Komisi mencapai 26,5% dari omzet, naik dari 25,4%\./);
  for (const commission of [
    { current: 26.4, previous: 25.4 },
    { current: 20, previous: 25 },
    { current: 30, previous: null },
  ])
    assert.ok(!ids(metrics({ commission })).includes("INS-12"), JSON.stringify(commission));
});

test("urutan peringatan > peluang > info, maksimal 2 per topik dan 5 total", () => {
  const result = evaluateInsights(
    metrics({
      revenue: { current: 120, previous: 100 },
      topTreatments: [
        { title: "Cuci Blow Dry", count: 77 },
        { title: "Gunting Rambut", count: 59 },
        { title: "Cuci", count: 36 },
      ],
      categories: [
        { name: "A", omzet: 50, previousOmzet: 100, previousItems: 30 },
        { name: "B", omzet: 60, previousOmzet: 100, previousItems: 30 },
        { name: "C", omzet: 70, previousOmzet: 100, previousItems: 30 },
      ],
      payments: { total: 10, cash: 8 },
      items: { total: 100, packages: 1, topPackage: "Paket Shafwah 1" },
      upcomingBirthdays: 2,
    }),
  );
  assert.equal(result.items.length, 5);
  assert.deepEqual(
    result.items.map((i) => i.level),
    ["peringatan", "peringatan", "peringatan", "peluang", "peluang"],
  );
  assert.equal(result.items.filter((i) => i.topic === "kategori").length, 2);
});

test("aturan nonaktif di JSON tidak dijalankan", () => {
  const config: InsightConfig = {
    ...defaultInsightConfig,
    aturan: defaultInsightConfig.aturan.map((r) => ({ ...r, aktif: r.id !== "INS-02" })),
  };
  assert.deepEqual(evaluateInsights(metrics(), config).items, []);
});

test("template mengisi placeholder dan membiarkan yang tidak dikenal", () => {
  assert.equal(fill("{a} dan {b}", { a: 1 }), "1 dan {b}");
});

test("periode pembanding sama panjang dan tepat sebelum periode", () => {
  const start = new Date("2026-10-01T00:00:00Z");
  const end = new Date("2026-11-01T00:00:00Z");
  const previous = previousPeriod({ start, end });
  assert.equal(previous.start.toISOString().slice(0, 10), "2026-08-31");
  assert.equal(previous.end.getTime(), start.getTime());
});

test("insight menolak akses tanpa admin sebelum membaca database", async () => {
  await assert.rejects(() => insights(null as unknown as Actor, {}), { status: 401 });
});

test("INS-08 prakiraan: perubahan terbesar yang di luar rentang, kategori kecil dilewati", () => {
  const category = (name: string, items: number, lastWeek: number) => ({
    name,
    items,
    low: items - 5,
    high: items + 5,
    lastWeek,
  });
  const find = (forecast: InsightMetrics["forecast"]) =>
    evaluateInsights(metrics({ forecast })).items.filter((i) => i.id === "INS-08");
  const [up, ...rest] = find([
    category("Perawatan Rambut", 115, 100),
    category("Perawatan Facial Acne", 14, 10),
    category("Perawatan Badan", 26, 20),
    category("Paket", 9, 3),
  ]);
  assert.equal(up.headline, "Perawatan Badan diperkirakan naik 30%");
  assert.equal(up.level, "peluang");
  assert.match(up.message, /Siapkan bahan/);
  assert.equal(rest.length, 0);
  const [down] = find([category("Perawatan Rambut", 80, 100)]);
  assert.equal(down.headline, "Perawatan Rambut diperkirakan turun 20%");
  assert.equal(down.level, "peringatan");
  assert.equal(find([category("Perawatan Rambut", 109, 100)]).length, 0);
  assert.equal(find(null).length, 0);
});
