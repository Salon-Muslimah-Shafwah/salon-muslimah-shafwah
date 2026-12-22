import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Treatment, TreatmentPackage } from "@/types/api";
import {
  ALL_CATEGORIES,
  categoryCounts,
  categoryInput,
  commissionLabel,
  draftFromPackage,
  draftFromTreatment,
  filterTreatments,
  packageInput,
  packageTreatmentOptions,
  parseCommission,
  priceDetail,
  priceSummary,
  resizePrices,
  serviceInput,
  toggledPackage,
  toggledService,
  UNCATEGORIZED,
} from "./catalog";

const treatment = (patch: Partial<Treatment>): Treatment => ({
  id: "1",
  title: "Creambath",
  active: true,
  categoryId: "2",
  priceType: "Fixed",
  prices: [50000],
  staffCommissionType: "PERCENTAGE",
  staffCommissionValue: 10,
  ...patch,
});

const pack: TreatmentPackage = {
  id: "9",
  title: "Paket Shafwah 1",
  active: true,
  price: 150000,
  categoryId: null,
  items: [
    { packageId: "9", treatmentId: "1", treatment: treatment({}) },
    { packageId: "9", treatmentId: "3", treatment: treatment({ id: "3", title: "Lulur" }) },
  ],
};

// Intl id-ID memakai spasi tak putus setelah "Rp".
const plain = (text: string) => text.replace(/\s/g, " ");

describe("ringkasan harga dan komisi", () => {
  it("menampilkan harga per jenis", () => {
    assert.equal(plain(priceSummary(treatment({}))), "Rp 50.000");
    assert.equal(
      plain(priceSummary(treatment({ priceType: "Range", prices: [95000, 290000] }))),
      "Rp 95.000–290.000",
    );
    assert.equal(
      plain(priceSummary(treatment({ priceType: "Option", prices: [70000, 60000, 65000] }))),
      "Rp 60.000–70.000",
    );
    assert.equal(priceSummary(treatment({ prices: null })), "Harga belum diisi");
  });

  it("memberi keterangan pilihan dan rentang", () => {
    assert.equal(
      priceDetail(treatment({ priceType: "Option", prices: [1, 2, 2] })),
      "2 pilihan harga",
    );
    assert.equal(
      priceDetail(treatment({ priceType: "Range", prices: [200000, 400000] })),
      "nominal diisi kasir",
    );
    assert.equal(priceDetail(treatment({})), null);
  });

  it("menandai menu tanpa tarif", () => {
    assert.equal(commissionLabel(10), "10%");
    assert.equal(commissionLabel(12.5), "12,5%");
    assert.equal(commissionLabel(null), "Belum diisi");
  });
});

describe("filter dan hitungan kategori", () => {
  const list = [
    treatment({ id: "1", title: "Smoothing" }),
    treatment({ id: "2", title: "Creambath", active: false }),
    treatment({ id: "3", title: "Lulur", categoryId: "5" }),
    treatment({ id: "4", title: "Demo", categoryId: null }),
  ];

  it("menghitung per kategori sesuai filter nonaktif", () => {
    const visible = categoryCounts(list, false);
    assert.equal(visible.get(ALL_CATEGORIES), 3);
    assert.equal(visible.get("2"), 1);
    assert.equal(visible.get(UNCATEGORIZED), 1);
    assert.equal(categoryCounts(list, true).get("2"), 2);
  });

  it("menyaring kategori, pencarian, dan mengurutkan aktif lebih dulu", () => {
    assert.deepEqual(
      filterTreatments(list, { category: "2", query: "", showInactive: true }).map((t) => t.id),
      ["1", "2"],
    );
    assert.deepEqual(
      filterTreatments(list, { category: ALL_CATEGORIES, query: "lul", showInactive: false }).map(
        (t) => t.id,
      ),
      ["3"],
    );
    assert.deepEqual(
      filterTreatments(list, { category: UNCATEGORIZED, query: "", showInactive: false }).map(
        (t) => t.id,
      ),
      ["4"],
    );
  });
});

describe("form menu satuan", () => {
  it("mengisi form dari menu yang ada dan untuk menu baru", () => {
    const draft = draftFromTreatment(
      treatment({ priceType: "Range", prices: [10, 20], staffCommissionValue: 7.5 }),
    );
    assert.deepEqual(draft.prices, [10, 20]);
    assert.equal(draft.commission, "7,5");
    const fresh = draftFromTreatment(null, "5");
    assert.deepEqual(fresh.prices, [null]);
    assert.equal(fresh.categoryId, "5");
    assert.equal(draftFromTreatment(treatment({ staffCommissionValue: null })).commission, "");
  });

  it("menyesuaikan kolom harga saat jenis harga diganti", () => {
    assert.deepEqual(resizePrices([10, 20, 30], "Fixed"), [10]);
    assert.deepEqual(resizePrices([10], "Range"), [10, null]);
    assert.deepEqual(resizePrices([10], "Option"), [10, null]);
    assert.deepEqual(resizePrices([10, 20, 30], "Option"), [10, 20, 30]);
  });

  it("membaca komisi dengan koma desimal", () => {
    assert.equal(parseCommission("12,5"), 12.5);
    assert.equal(parseCommission(" "), null);
    assert.ok(Number.isNaN(parseCommission("10%")));
    assert.ok(Number.isNaN(parseCommission("1.234")));
  });

  it("membuat payload yang lolos aturan backend", () => {
    const result = serviceInput({
      title: "  Hair Spa ",
      categoryId: "2",
      priceType: "Option",
      prices: [75000, 65000, 75000],
      labels: [],
      commission: "10",
      active: true,
    });
    assert.ok(result.ok);
    assert.deepEqual(result.input, {
      title: "Hair Spa",
      active: true,
      categoryId: "2",
      priceType: "Option",
      prices: [65000, 75000],
      priceLabels: null,
      staffCommissionType: "PERCENTAGE",
      staffCommissionValue: 10,
    });
    const uncategorized = serviceInput({ ...draftFromTreatment(treatment({})), categoryId: "" });
    assert.ok(uncategorized.ok && uncategorized.input.categoryId === null);
  });

  it("menolak isian yang tidak valid", () => {
    const base = draftFromTreatment(treatment({}));
    const check = (patch: Partial<typeof base>) => {
      const result = serviceInput({ ...base, ...patch });
      assert.ok(!result.ok);
      return result.errors;
    };
    assert.ok(check({ title: " " }).title);
    assert.ok(check({ prices: [null] }).prices);
    assert.ok(check({ prices: [0] }).prices);
    assert.ok(check({ priceType: "Range", prices: [20, 20] }).prices);
    assert.ok(check({ priceType: "Option", prices: [20, 20] }).prices);
    assert.ok(check({ commission: "" }).commission);
    assert.ok(check({ commission: "101" }).commission);
  });

  it("mengirim ulang data lengkap saat menonaktifkan", () => {
    assert.deepEqual(toggledService(treatment({ staffCommissionValue: null }), false), {
      title: "Creambath",
      active: false,
      categoryId: "2",
      priceType: "Fixed",
      prices: [50000],
      priceLabels: null,
      staffCommissionType: "PERCENTAGE",
      staffCommissionValue: null,
    });
  });
});

describe("form paket dan kategori", () => {
  it("membuat payload paket tanpa isi ganda", () => {
    const draft = { ...draftFromPackage(pack), treatmentIds: ["1", "3", "1"] };
    const result = packageInput(draft);
    assert.ok(result.ok);
    assert.deepEqual(result.input.treatmentIds, ["1", "3"]);
    assert.equal(result.input.categoryId, null);
    assert.deepEqual(toggledPackage(pack, false).treatmentIds, ["1", "3"]);
  });

  it("mewajibkan nama, harga dan isi paket", () => {
    const result = packageInput(draftFromPackage(null));
    assert.ok(!result.ok);
    assert.deepEqual(Object.keys(result.errors).sort(), ["price", "title", "treatmentIds"]);
  });

  it("menampilkan menu nonaktif hanya bila sudah ada di paket", () => {
    const list = [treatment({ id: "1" }), treatment({ id: "2", active: false, title: "Lama" })];
    assert.deepEqual(
      packageTreatmentOptions(list, []).map((t) => t.id),
      ["1"],
    );
    assert.deepEqual(
      packageTreatmentOptions(list, ["2"]).map((t) => t.id),
      ["1", "2"],
    );
  });

  it("menyimpan catatan kategori lama", () => {
    const current = { id: "2", title: "Rambut", subTitle: null, notes: "catatan" };
    const result = categoryInput({ title: " Perawatan Rambut ", subTitle: "" }, current);
    assert.deepEqual(result, {
      ok: true,
      input: { title: "Perawatan Rambut", subTitle: null, notes: "catatan" },
    });
    assert.deepEqual(categoryInput({ title: "", subTitle: "" }, null), {
      ok: false,
      error: "Isi nama kategori.",
    });
  });
});

describe("nama pilihan harga", () => {
  const draft = (labels: string[], prices = [70000, 60000]) => ({
    ...draftFromTreatment(null),
    title: "Creambath",
    priceType: "Option" as const,
    prices,
    labels,
    commission: "10",
  });

  it("ikut terurut bersama harganya", () => {
    const result = serviceInput(draft(["M", "S"]));
    assert.ok(result.ok);
    assert.deepEqual(result.input.prices, [60000, 70000]);
    assert.deepEqual(result.input.priceLabels, ["S", "M"]);
  });

  it("boleh kosong semua, tidak boleh setengah, kembar, atau berharga sama", () => {
    const empty = serviceInput(draft([]));
    assert.ok(empty.ok);
    assert.equal(empty.input.priceLabels, null);
    assert.equal(serviceInput(draft(["S", ""])).ok, false);
    assert.equal(serviceInput(draft(["S", "S"])).ok, false);
    assert.equal(serviceInput(draft(["S", "M", "L"], [1000, 1000, 2000])).ok, false);
  });

  it("tetap terbawa saat menu dinonaktifkan dan tampil di daftar", () => {
    const menu = treatment({ priceType: "Option", prices: [1, 2], priceLabels: ["S", "M"] });
    assert.deepEqual(toggledService(menu, false).priceLabels, ["S", "M"]);
    assert.equal(priceDetail(menu), "S / M");
  });
});
