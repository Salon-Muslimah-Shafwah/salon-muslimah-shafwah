import { test } from "node:test";
import assert from "node:assert/strict";
import { demoData } from "../src/lib/environment.js";
import { forecastReplySchema, presentForecast } from "../src/services/forecast.js";
import { whatsappConfig } from "../src/services/whatsapp-gateway.js";

const reply = {
  cukup: true,
  hari_data: 176,
  minimal_hari: 56,
  data_sampai: "2026-10-31",
  model: "rata_hari_sama",
  mae: { random_forest: 1.23, rata_hari_sama: 1.16 },
  harian: [{ tanggal: "2026-11-01", prediksi: 28.8, bawah: 25.6, atas: 35.9 }],
  kategori: [
    { kategori: "Paket", prediksi: 6, bawah: 2, atas: 9, minggu_lalu: 9 },
    { kategori: "Perawatan Rambut", prediksi: 97.8, bawah: 80, atas: 120, minggu_lalu: 108 },
  ],
};

test("balasan prakiraan diterjemahkan dan kategori diurutkan dari yang terbanyak", () => {
  const result = presentForecast(forecastReplySchema.parse(reply));
  assert.ok(result.ready);
  assert.equal(result.error, 1.16);
  assert.deepEqual(result.daily, [{ date: "2026-11-01", items: 28.8, low: 25.6, high: 35.9 }]);
  assert.deepEqual(
    result.categories.map((c) => c.name),
    ["Perawatan Rambut", "Paket"],
  );
});

test("data belum cukup dan balasan yang tidak dikenal", () => {
  assert.deepEqual(
    presentForecast(forecastReplySchema.parse({ cukup: false, hari_data: 12, minimal_hari: 56 })),
    { ready: false, days: 12, minDays: 56 },
  );
  assert.equal(forecastReplySchema.safeParse({ ...reply, model: "prophet" }).success, false);
  assert.equal(forecastReplySchema.safeParse({ pesan: "galat" }).success, false);
});

test("DEMO_DATA: hanya tulisan false yang mematikan, dan WhatsApp live mengikutinya", () => {
  const names = ["DEMO_DATA", "WHATSAPP_URL", "WHATSAPP_API_KEY", "WHATSAPP_MODE"];
  const before = names.map((name) => process.env[name]);
  try {
    Object.assign(process.env, {
      WHATSAPP_URL: "http://localhost:1",
      WHATSAPP_API_KEY: "uji",
      WHATSAPP_MODE: "live",
    });
    delete process.env.DEMO_DATA;
    assert.equal(demoData(), true);
    for (const value of ["", "0", "no", "true"]) {
      process.env.DEMO_DATA = value;
      assert.equal(demoData(), true, value);
      assert.equal(whatsappConfig()?.mode, "test");
    }
    process.env.DEMO_DATA = " False ";
    assert.equal(demoData(), false);
    assert.equal(whatsappConfig()?.mode, "live");
  } finally {
    names.forEach((name, i) => {
      if (before[i] === undefined) delete process.env[name];
      else process.env[name] = before[i];
    });
  }
});
