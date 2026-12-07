import { test } from "node:test";
import assert from "node:assert/strict";
import {
  rfmScores,
  scoreMembers,
  segmentOf,
  sortSegmentMembers,
  summarizeSegments,
} from "../src/services/rfm.js";

test("skor persentil 1..5, nilai kembar memakai rank rata-rata", () => {
  assert.deepEqual(rfmScores([10, 20, 30, 40, 50]), [1, 2, 3, 4, 5]);
  // Rank 1..10 → ceil(rank / 10 × 5): dua nilai per skor.
  assert.deepEqual(rfmScores([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]), [1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
  // Tiga nilai kembar di rank 1–3 → rank rata-rata 2 dari 4 → ceil(2,5) = 3.
  assert.deepEqual(rfmScores([7, 7, 7, 9]), [3, 3, 3, 5]);
  assert.deepEqual(rfmScores([5]), [5]);
  assert.deepEqual(rfmScores([]), []);
});

test("aturan segmen SCRUM-24 di setiap batas", () => {
  const table: [number, number, string][] = [
    [4, 4, "Champions"],
    [5, 5, "Champions"],
    [3, 5, "Loyal"],
    [5, 3, "Loyal"],
    [2, 3, "At Risk"],
    [1, 5, "At Risk"],
    [3, 2, "Potensial"],
    [5, 1, "Potensial"],
    [2, 2, "Tidak Aktif"],
    [1, 1, "Tidak Aktif"],
  ];
  for (const [r, f, segment] of table) assert.equal(segmentOf(r, f), segment, `R${r} F${f}`);
});

test("recency dihitung dari tanggal acuan; makin baru makin tinggi skor R", () => {
  const scored = scoreMembers(
    [
      { id: "1", lastVisit: "2026-10-31", frequency: 9, monetary: 900 },
      { id: "2", lastVisit: "2026-10-01", frequency: 8, monetary: 800 },
      { id: "3", lastVisit: "2026-10-30", frequency: 1, monetary: 100 },
      { id: "4", lastVisit: "2026-08-01", frequency: 1, monetary: 50 },
      { id: "5", lastVisit: "2026-10-20", frequency: 4, monetary: 400 },
    ],
    "2026-10-31",
  );
  assert.deepEqual(
    scored.map((m) => [m.id, m.recencyDays, `${m.r}${m.f}${m.m}`, m.segment]),
    [
      ["1", 0, "555", "Champions"],
      ["2", 30, "244", "At Risk"],
      ["3", 1, "422", "Potensial"],
      ["4", 91, "121", "Tidak Aktif"],
      ["5", 11, "333", "Loyal"],
    ],
  );
});

test("ringkasan segmen menjumlah member dan belanja per segmen", () => {
  const summary = summarizeSegments([
    { segment: "Champions", monetary: 300 },
    { segment: "Champions", monetary: 200 },
    { segment: "At Risk", monetary: 500 },
  ]);
  assert.equal(summary.members, 3);
  assert.equal(summary.spend, 1000);
  assert.deepEqual(summary.counts, {
    Champions: 2,
    Loyal: 0,
    Potensial: 0,
    "At Risk": 1,
    "Tidak Aktif": 0,
  });
  assert.equal(summary.spendBySegment.Champions, 500);
});

test("daftar segmen urut segmen, lalu belanja terbesar, lalu kunjungan terbaru", () => {
  const rows = sortSegmentMembers([
    { id: "1", segment: "Tidak Aktif" as const, monetary: 900, recencyDays: 100 },
    { id: "2", segment: "At Risk" as const, monetary: 100, recencyDays: 60 },
    { id: "3", segment: "Champions" as const, monetary: 200, recencyDays: 3 },
    { id: "4", segment: "At Risk" as const, monetary: 500, recencyDays: 90 },
    { id: "5", segment: "Champions" as const, monetary: 200, recencyDays: 1 },
    { id: "6", segment: "Loyal" as const, monetary: 50, recencyDays: 10 },
  ]);
  assert.deepEqual(
    rows.map((row) => row.id),
    ["5", "3", "6", "4", "2", "1"],
  );
});
