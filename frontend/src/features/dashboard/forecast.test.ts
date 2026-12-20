import { test } from "node:test";
import assert from "node:assert/strict";
import { forecastView } from "./forecast";

test("prakiraan: total, hari teramai, rentang dibulatkan keluar, kategori kosong disembunyikan", () => {
  const view = forecastView({
    ready: true,
    to: "2026-10-31",
    model: "rata_hari_sama",
    error: 1.2,
    daily: [
      { date: "2026-11-01", items: 28.75, low: 25.6, high: 35.1 },
      { date: "2026-11-02", items: 18.5, low: 15.3, high: 25.6 },
    ],
    categories: [
      { name: "Perawatan Rambut", items: 97.8, low: 80.2, high: 120.1, lastWeek: 108 },
      { name: "Tanpa kategori", items: 0.2, low: 0, high: 1, lastWeek: 0 },
    ],
  });
  assert.equal(view.total, 47);
  assert.equal(view.busiest.date, "2026-11-01");
  assert.equal(view.days[0].label, "Min 1");
  assert.equal(view.days[0].range, "25–36");
  assert.deepEqual(
    view.categories.map((c) => [c.display, c.note]),
    [["±98", "80–121 · minggu lalu 108"]],
  );
  assert.match(view.method, /rata-rata hari yang sama/);
});
