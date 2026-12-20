import { test } from "node:test";
import assert from "node:assert/strict";
import data from "../src/data/pricelist-2027.json" with { type: "json" };
import { planPricelist, pricelistSchema, titleKey } from "../src/lib/pricelist.js";

const list = pricelistSchema.parse(data);
const row = (id: bigint, title: string, prices: number[], patch = {}) => ({
  id,
  title,
  active: true,
  priceType: prices.length > 1 ? "Option" : "Fixed",
  prices: JSON.stringify(prices),
  priceLabels: null,
  ...patch,
});

test("pricelist 2027 lengkap dan harga per ukuran berlabel S/M/L/XL", () => {
  assert.equal(list.menu.length, 43);
  assert.equal(list.paket.length, 10);
  for (const item of list.menu.filter((menu) => menu.jenis === "Option"))
    assert.deepEqual(item.label, ["S", "M", "L", "XL"], item.nama);
});

test("database kosong: semua menu dibuat, tidak ada yang dinonaktifkan", () => {
  const plan = planPricelist(list, [], []);
  assert.ok(plan.menus.every((menu) => menu.row === null && menu.changed));
  assert.deepEqual([plan.retiredMenus, plan.retiredPackages], [[], []]);
});

test("menu lama dicocokkan lewat nama atau alias, sisanya dinonaktifkan", () => {
  const plan = planPricelist(
    list,
    [
      row(17n, "Smoothing (Offer Tebal, Panjang + 100)", [250000, 500000]),
      row(9n, "Poni", [15000]),
      row(38n, "Facial Whitening", [95000]),
      row(55n, "Transaksi Buku - Komisi 10%", [1], { active: false, prices: null }),
    ],
    [{ id: 2n, title: "Paket Shafwah 1", active: true, price: 150000, contents: [] }],
  );
  const found = (name: string) => plan.menus.find((menu) => menu.item.nama === name)!;
  assert.equal(found("Smoothing").row?.id, 17n);
  assert.equal(found("Smoothing").changed, true);
  assert.equal(found("Poni").changed, false);
  assert.deepEqual(
    plan.retiredMenus.map((menu) => menu.title),
    ["Facial Whitening"],
  );
  assert.deepEqual(
    plan.retiredPackages.map((pack) => pack.title),
    ["Paket Shafwah 1"],
  );
});

test("judul kembar: baris aktif yang dipakai, kembarannya dinonaktifkan", () => {
  const plan = planPricelist(
    list,
    [row(1n, "poni", [1], { active: false }), row(2n, "Poni", [15000]), row(3n, "PONI", [9000])],
    [],
  );
  assert.equal(plan.menus.find((menu) => menu.item.nama === "Poni")!.row?.id, 2n);
  assert.deepEqual(
    plan.retiredMenus.map((menu) => menu.id),
    [3n],
  );
});

test("titleKey membedakan menu gabungan", () => {
  assert.equal(titleKey("Hair Spa A, Plus Pijat"), titleKey("hair spa a plus pijat"));
  assert.notEqual(titleKey("Catok + Vitamin"), titleKey("Catok Vitamin"));
});
