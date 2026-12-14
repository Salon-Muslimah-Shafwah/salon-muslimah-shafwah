import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { menuGroups, menuMatches, menuNote, splitTitle } from "./menu-display";
import type { MenuItem } from "./pricing";

const item = (title: string, overrides: Partial<MenuItem> = {}): MenuItem => ({
  key: title,
  type: "SINGLE",
  refId: "1",
  title,
  group: "2",
  priceType: "Fixed",
  prices: [50000],
  ...overrides,
});
const option = (title: string) =>
  item(title, { priceType: "Option", prices: [50000, 55000, 60000, 70000] });
const range = (title: string) => item(title, { priceType: "Range", prices: [300000, 600000] });

describe("splitTitle (nama dan rincian di kartu menu)", () => {
  const cases: [string, string, string | null][] = [
    ["Creambath A Plus Pijat Bahu Dada", "Creambath A", "+ Pijat Bahu & Dada"],
    ["Hair Spa A, Plus Pijat Bahu Dada", "Hair Spa A", "+ Pijat Bahu & Dada"],
    ["Hair Mask Keratin/Matrix Non Pijat", "Hair Mask Keratin / Matrix", "Non Pijat"],
    ["Facial Acne, Tea Tree Oil", "Facial Acne", "Tea Tree Oil"],
    ["Lulur (Body Scrub)", "Lulur", "Body Scrub"],
    ["Body Steam/Sauna (+ Rempah 10k)", "Body Steam / Sauna", "+ Rempah 10k"],
    ["Manicure + Massage Jari + Vitamin Kuku", "Manicure", "+ Massage Jari + Vitamin Kuku"],
    ["Makeup Simple/Wisuda, Mulai dari", "Makeup Simple / Wisuda", "Harga mulai dari"],
    ["Menyewakan Baju Kartinian, Mulai Dari", "Menyewakan Baju Kartinian", "Harga mulai dari"],
    // Umur dan gabungan dua hal adalah bagian dari nama, bukan rincian.
    ["Creambath Anak (2-7 tahun)", "Creambath Anak (2–7 tahun)", null],
    ["Catok + Vitamin", "Catok + Vitamin", null],
    ["Coloring / Cat Rambut Warna", "Coloring / Cat Rambut Warna", null],
    ["Gunting rambut", "Gunting Rambut", null],
    ["Bleaching Tangan & Kaki", "Bleaching Tangan & Kaki", null],
  ];
  for (const [title, name, detail] of cases)
    it(title, () => assert.deepEqual(splitTitle(title), { name, detail }));

  it("judul yang tidak bisa dipecah tetap tampil utuh", () => {
    for (const title of ["Plus Pijat", "(Promo)", ", Mulai dari", "Non Pijat"])
      assert.equal(splitTitle(title).name.length > 0, true, title);
  });
});

describe("menuNote (baris kecil di bawah nama)", () => {
  it("menu rambut menyebut dasar harganya", () => {
    assert.equal(menuNote(option("Creambath B"), "Perawatan Rambut"), "Ada varian ukuran");
    assert.equal(menuNote(range("Smoothing"), "Perawatan Rambut"), "Tergantung panjang rambut");
    assert.equal(
      menuNote(option("Creambath A Plus Pijat Bahu Dada"), "Perawatan Rambut"),
      "+ Pijat Bahu & Dada · Ada varian",
    );
  });
  it("di luar rambut tidak menyebut rambut", () => {
    assert.equal(menuNote(option("Lulur"), "Perawatan Badan"), "Ada varian");
    assert.equal(menuNote(range("Lulur"), "Perawatan Badan"), "Harga menyesuaikan");
  });
  it("pilihan dengan satu harga dianggap harga tetap", () => {
    const single = item("Ratus V", { priceType: "Option", prices: [40000] });
    assert.equal(menuNote(single, "Perawatan Badan"), null);
  });
  it("harga tetap: keterangan yang dikenal, atau kosong", () => {
    assert.equal(menuNote(item("Gunting rambut"), "Perawatan Rambut"), "Potong rapi sesuai model");
    assert.equal(menuNote(item("Menu Baru"), "Perawatan Rambut"), null);
  });
  it("paket menyebut isinya", () => {
    const paket = item("Paket Rileks 2", {
      type: "PACKAGE",
      contents: ["Full Body Massage", "Creambath B", "Lulur (Body Scrub)"],
    });
    assert.equal(menuNote(paket, "Paket"), "Full Body Massage, Creambath B, Lulur");
    assert.equal(menuNote(item("Paket X", { type: "PACKAGE", contents: [] }), "Paket"), null);
  });
});

describe("menuGroups (kelompok kecil dalam kategori)", () => {
  const titles = (groups: ReturnType<typeof menuGroups>) =>
    groups.map((group) => [group.label, group.items.map((entry) => entry.title)]);

  it("rambut dibagi tiga dengan urutan tetap", () => {
    const menu = [
      "Bleaching Rambut",
      "Catok + Vitamin",
      "Creambath Anak (2-7 tahun)",
      "Creambath B",
      "Creambath A Plus Pijat Bahu Dada",
      "Cuci Blow Dry",
      "Gunting Cuci Blow Dry",
      "Gunting rambut",
      "Hair Spa B",
      "Hair Mask Natural Non Pijat",
      "Poni",
      "Smoothing",
      "Cat Rambut Tutup Uban",
    ].map((title) => item(title));
    assert.deepEqual(titles(menuGroups(menu, "Perawatan Rambut")), [
      [
        "Potong & Styling",
        ["Cuci Blow Dry", "Gunting rambut", "Gunting Cuci Blow Dry", "Poni", "Catok + Vitamin"],
      ],
      [
        "Perawatan & Spa",
        [
          "Creambath A Plus Pijat Bahu Dada",
          "Creambath B",
          "Creambath Anak (2-7 tahun)",
          "Hair Mask Natural Non Pijat",
          "Hair Spa B",
        ],
      ],
      ["Pewarnaan & Pelurusan", ["Cat Rambut Tutup Uban", "Bleaching Rambut", "Smoothing"]],
    ]);
  });
  it("menu yang belum dikenal tetap tampil di akhir", () => {
    const groups = menuGroups([item("Menu Baru"), item("Poni")], "Perawatan Rambut");
    assert.deepEqual(titles(groups), [
      ["Potong & Styling", ["Poni"]],
      ["Lainnya", ["Menu Baru"]],
    ]);
  });
  it("kategori tanpa kelompok, atau semuanya belum dikenal, tampil tanpa judul kecil", () => {
    const facial = [item("Facial Whitening"), item("Totok Aura Wajah")];
    assert.deepEqual(titles(menuGroups(facial, "Perawatan Facial Acne")), [
      [null, ["Facial Whitening", "Totok Aura Wajah"]],
    ]);
    assert.deepEqual(titles(menuGroups([item("Menu Baru")], "Perawatan Rambut")), [
      [null, ["Menu Baru"]],
    ]);
  });
  it("tidak ada menu yang hilang atau dobel", () => {
    const menu = [
      "Massage Kaki",
      "Pijat Tangan",
      "Bleaching Tangan & Kaki",
      "Pedicure",
      "Aneh",
    ].map((title) => item(title));
    const shown = menuGroups(menu, "Perawatan Badan").flatMap((group) => group.items);
    assert.equal(shown.length, menu.length);
    assert.deepEqual(new Set(shown), new Set(menu));
  });
});

describe("menuMatches (pencarian menu)", () => {
  const hair = "Perawatan Rambut";
  it("mencari di judul asli, nama di kartu, dan keterangan", () => {
    const mask = item("Hair Mask Keratin/Matrix Non Pijat");
    assert.equal(menuMatches(mask, hair, "keratin/matrix"), true);
    assert.equal(menuMatches(mask, hair, "keratin / matrix"), true);
    assert.equal(menuMatches(item("Gunting rambut"), hair, "potong"), true);
    assert.equal(menuMatches(item("Poni"), hair, "smoothing"), false);
  });
});
