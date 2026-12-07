import assert from "node:assert/strict";
import { test } from "node:test";
import {
  dayCount,
  isoWeekStart,
  monthRange,
  percentChange,
  periodParams,
  presetRange,
  rangeLabel,
  readPeriod,
} from "./period";

test("preset periode berjalan sampai hari ini, minggu mulai Senin", () => {
  const today = "2026-12-02"; // Rabu
  assert.deepEqual(presetRange("today", today), { from: today, to: today });
  assert.deepEqual(presetRange("week", today), { from: "2026-11-30", to: today });
  assert.deepEqual(presetRange("week", "2026-12-06"), { from: "2026-11-30", to: "2026-12-06" });
  assert.deepEqual(presetRange("month", today), { from: "2026-12-01", to: today });
  assert.deepEqual(presetRange("year", today), { from: "2026-01-01", to: today });
});

test("bulan penuh untuk tombol data terakhir, dipotong di hari ini", () => {
  assert.deepEqual(monthRange("2026-10-31", "2026-12-02"), {
    from: "2026-10-01",
    to: "2026-10-31",
  });
  assert.deepEqual(monthRange("2026-02-10", "2026-12-02"), {
    from: "2026-02-01",
    to: "2026-02-28",
  });
  assert.deepEqual(monthRange("2026-12-01", "2026-12-02"), {
    from: "2026-12-01",
    to: "2026-12-02",
  });
});

test("label rentang mengikuti desain", () => {
  assert.equal(rangeLabel({ from: "2026-10-01", to: "2026-10-31" }), "1–31 Okt 2026");
  assert.equal(rangeLabel({ from: "2026-12-02", to: "2026-12-02" }), "2 Des 2026");
  assert.equal(rangeLabel({ from: "2026-09-28", to: "2026-10-04" }), "28 Sep – 4 Okt 2026");
  assert.equal(rangeLabel({ from: "2025-12-30", to: "2026-01-02" }), "30 Des 2025 – 2 Jan 2026");
  assert.equal(dayCount({ from: "2026-10-01", to: "2026-10-31" }), 31);
});

test("perubahan persen null tanpa pembanding", () => {
  assert.equal(percentChange(110, 100), 10);
  assert.equal(percentChange(5, 0), null);
  assert.equal(Math.round(percentChange(63_980, 64_700)! * 10) / 10, -1.1);
});

test("periode dibaca dari query string dan kembali ke Bulan ini bila tidak valid", () => {
  const today = "2026-12-02";
  const read = (query: string) => readPeriod(new URLSearchParams(query), today);
  assert.deepEqual(read("dari=2026-10-01&sampai=2026-10-31"), {
    preset: "custom",
    range: { from: "2026-10-01", to: "2026-10-31" },
  });
  assert.equal(read("periode=tahun").preset, "year");
  assert.equal(read("dari=2026-10-31&sampai=2026-10-01").preset, "month");
  assert.equal(read("dari=2026-02-30&sampai=2026-03-01").preset, "month");
  assert.equal(read("periode=aneh").preset, "month");
  assert.deepEqual(periodParams("week"), { periode: "minggu" });
  assert.deepEqual(periodParams("custom", { from: "2026-10-01", to: "2026-10-31" }), {
    dari: "2026-10-01",
    sampai: "2026-10-31",
  });
});

test("awal minggu ISO selalu Senin, termasuk lintas bulan dan tahun", () => {
  assert.equal(isoWeekStart("2026-12-02"), "2026-11-30"); // Rabu
  assert.equal(isoWeekStart("2026-11-30"), "2026-11-30"); // Senin
  assert.equal(isoWeekStart("2026-12-06"), "2026-11-30"); // Minggu
  assert.equal(isoWeekStart("2027-01-03"), "2026-12-28"); // Minggu, minggu ISO 2026-W53
});
