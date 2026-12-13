import { test } from "node:test";
import assert from "node:assert/strict";
import type { Catalog, PriceType, Treatment } from "@/types/api";
import { HINT_LIMIT, mentionsPrice, menuHint } from "./menu-match";

let id = 0;
function treatment(title: string, prices: number[], active = true): Treatment {
  const priceType: PriceType = prices.length === 1 ? "Fixed" : "Option";
  id += 1;
  return {
    id: String(id),
    title,
    active,
    categoryId: "1",
    priceType,
    prices,
    staffCommissionType: null,
    staffCommissionValue: null,
  };
}

const lulur = treatment("Lulur (Body Scrub)", [85_000]);
const creambathB = treatment("Creambath B", [50_000, 55_000, 60_000, 70_000]);
const catalog: Catalog = {
  categories: [],
  treatments: [
    treatment("Creambath A Plus Pijat Bahu Dada", [65_000, 70_000, 75_000, 80_000]),
    treatment("Creambath Anak (2-7 tahun)", [40_000, 55_000]),
    creambathB,
    { ...treatment("Smoothing", [300_000, 600_000]), priceType: "Range" },
    treatment("Hair Mask Natural Non Pijat", [60_000]),
    treatment("Hair Spa A, Plus Pijat Bahu Dada", [75_000, 90_000]),
    treatment("Hair Spa B", [60_000, 75_000]),
    treatment("Pedicure + Spa Kaki + Vitamin Kuku", [80_000]),
    treatment("Gunting Blow Dry", [30_000]),
    treatment("Gunting rambut", [25_000]),
    treatment("Cat Rambut Tutup Uban", [150_000]),
    treatment("Massage Punggung", [50_000]),
    treatment("Pijat Tangan", [35_000]),
    lulur,
    ...["Acne, Tea Tree Oil", "Oxy Acne", "Laser IPL Acne", "Whitening", "Detox Glow", "Oxy Glow"]
      .concat("CC Glow", "Microdermabrasi")
      .map((name) => treatment(`Facial ${name}`, [95_000])),
    treatment("Cat Rambut", [100_000], false),
    treatment("Masker Badan", [70_000], false),
  ],
  packages: [
    { id: "1", title: "Paket Shafwah 1", active: false, price: 150_000, categoryId: null },
    { id: "7", title: "Paket Hair 1", active: true, price: 100_000, categoryId: null },
    { id: "8", title: "Paket Hair 2", active: true, price: 80_000, categoryId: null },
    { id: "9", title: "Paket Rileks 1", active: true, price: 155_000, categoryId: null },
  ].map((item) => ({
    ...item,
    items: (item.id === "7" ? [creambathB, lulur] : []).map((one) => ({
      packageId: item.id,
      treatmentId: one.id,
      treatment: one,
    })),
  })),
};

const titles = (question: string, answer = "") =>
  menuHint(question, answer, catalog).items.map((item) => item.title);

test("harga resmi diambil dari katalog kasir, bukan dari jawaban chatbot", () => {
  const [item, ...rest] = menuHint(
    "Harga smoothing berapa?",
    "Smoothing mulai Rp250.000 sampai Rp500.000, Kak.",
    catalog,
  ).items;
  assert.equal(item.title, "Smoothing");
  assert.match(item.price.replace(/\s/g, " "), /^Rp 300\.000–600\.000$/);
  assert.equal(rest.length, 0);
});

test("kata yang lebih lengkap mempersempit pilihan", () => {
  assert.deepEqual(titles("Harga hair spa?"), ["Hair Spa B", "Hair Spa A, Plus Pijat Bahu Dada"]);
  assert.deepEqual(titles("creambath A berapa"), ["Creambath A Plus Pijat Bahu Dada"]);
  assert.deepEqual(titles("Creambath buat anak 5 tahun"), ["Creambath Anak (2-7 tahun)"]);
  assert.deepEqual(titles("Harga Paket Hair 1?"), ["Paket Hair 1"]);
  assert.equal(titles("Bedanya creambath sama hair spa apa?").length, 5);
});

test("kata sehari-hari dikenali", () => {
  assert.deepEqual(titles("Harga potong rambut?"), ["Gunting rambut"]);
  assert.deepEqual(titles("pijat punggung ada?"), ["Massage Punggung"]);
  assert.deepEqual(titles("cream bath B harganya?"), ["Creambath B"]);
  assert.equal(titles("pijat").includes("Hair Mask Natural Non Pijat"), false);
  assert.deepEqual(titles("Wajahku berjerawat, cocoknya facial apa?").toSorted(), [
    "Facial Acne, Tea Tree Oil",
    "Facial Laser IPL Acne",
    "Facial Oxy Acne",
  ]);
});

test("pertanyaan tanpa menu tidak memunculkan kartu", () => {
  for (const question of ["Jam tutup salon?", "Buka tahun baru?", "Jadwal besok full?", "Halo", ""])
    assert.deepEqual(menuHint(question, "Salon buka pukul 09.00.", catalog), {
      items: [],
      more: 0,
      inactive: [],
    });
  // "Smoothing" hanya disebut sambil lalu.
  assert.deepEqual(titles("Ada promo apa?", "Diskon 20% kecuali smoothing."), []);
});

test("saran chatbot dicocokkan lewat nama menu di jawaban", () => {
  const answer =
    "Bisa pilih **Hair Mask Natural Non Pijat**, atau Creambath A Plus + Pijat Bahu Dada.";
  assert.deepEqual(titles("Rambutku kering, bagusnya diapain?", answer), [
    "Creambath A Plus Pijat Bahu Dada",
    "Hair Mask Natural Non Pijat",
  ]);
});

test("paket dan menu nonaktif di jawaban diperingatkan", () => {
  const hint = menuHint(
    "Ada paket apa?",
    "- **Paket Shafwah 1 (Rp150.000)**\n- Masker Badan\n- Cat Rambut Tutup Uban",
    catalog,
  );
  assert.deepEqual(hint.inactive, ["Masker Badan", "Paket Shafwah 1"]);
  assert.deepEqual(
    hint.items.map((item) => item.title),
    ["Paket Hair 1", "Paket Hair 2", "Paket Rileks 1"],
  );
  assert.equal(hint.items[0].contents, "Creambath B + Lulur (Body Scrub)");
});

test("hasil dibatasi dan sisanya dihitung", () => {
  const hint = menuHint("Harga facial?", "", catalog);
  assert.equal(hint.items.length, HINT_LIMIT);
  assert.equal(hint.more, 8 - HINT_LIMIT);
});

test("nominal rupiah di jawaban dikenali", () => {
  assert.equal(mentionsPrice("mulai Rp250.000"), true);
  assert.equal(mentionsPrice("Rp 95.000"), true);
  assert.equal(mentionsPrice("diskon 20%"), false);
});
