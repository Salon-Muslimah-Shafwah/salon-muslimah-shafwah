import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { sampleSale } from "@/features/kasir/test-fixtures";
import type { TreatmentHistoryItem } from "@/types/api";
import { groupVisits, memberHabits, memberStats, visitSource, type Visit } from "./history";

function historyOf(id: string, date: string, total: number, notes: string, picks: number[]) {
  const sale = sampleSale({ id, date, actualPrice: total, notes });
  return picks.map((index): TreatmentHistoryItem => ({
    ...sale.items[index],
    id: `${id}-${index}`,
    transaction: {
      id,
      date,
      notes,
      paymentMethod: sale.paymentMethod,
      actualPrice: total,
      voucherDiscountAmount: 0,
    },
  }));
}

const items = [
  ...historyOf("42", "2026-12-01T14:32:00.000+07:00", 330000, "Sumber: Walk-in", [0, 1, 2]),
  ...historyOf("30", "2026-11-18T10:00:00.000+07:00", 55000, "Sumber: Reservasi WhatsApp", [0]),
];

describe("riwayat member", () => {
  it("mengelompokkan item per kunjungan", () => {
    const visits = groupVisits(items);
    assert.equal(visits.length, 2);
    assert.equal(visits[0].number, "TRX-20261201-0042");
    assert.deepEqual(
      visits[0].items.map((item) => `${item.title}/${item.staffName}`),
      ["Creambath B/Eli", "Facial Detox Glow/Ningsih", "Cat Rambut/Yuni"],
    );
    assert.equal(visits[1].source, "Reservasi WhatsApp");
  });

  it("statistik, menu favorit, stylist langganan per kunjungan", () => {
    const stats = memberStats(groupVisits(items));
    assert.equal(stats.visits, 2);
    assert.equal(stats.totalSpent, 385000);
    assert.equal(stats.average, 192500);
    assert.deepEqual(stats.favoriteMenus[0], { name: "Creambath B", count: 2 });
    assert.deepEqual(stats.favoriteStylists[0], { name: "Eli", count: 2 });
  });

  it("sumber kunjungan dari catatan", () => {
    assert.equal(visitSource("Sumber: Google Maps"), "Google Maps");
    assert.equal(visitSource(null), null);
  });
});

/** Kunjungan ringkas untuk tes kebiasaan: tanggal WIB + daftar [categoryId, paket?]. */
function visit(id: string, date: string, picks: [string | null, boolean?][] = [["1"]]): Visit {
  return {
    transactionId: id,
    number: `TRX-${id}`,
    date: `${date}T10:00:00.000+07:00`,
    total: 50000,
    discount: 0,
    method: "CASH",
    source: null,
    items: picks.map(([categoryId, isPackage = false], index) => ({
      id: `${id}-${index}`,
      title: "Menu",
      staffName: "Eli",
      price: 50000,
      categoryId,
      isPackage,
    })),
  };
}

const categories = new Map([
  ["1", "Perawatan Rambut"],
  ["2", "Perawatan Badan"],
]);

describe("kebiasaan member", () => {
  it("menyimpan kategori dan penanda paket di item kunjungan", () => {
    const [first] = groupVisits(items);
    assert.equal(first.items[0].categoryId, "1");
    assert.equal(first.items[0].isPackage, false);
  });

  it("transaksi di hari yang sama dihitung satu kunjungan", () => {
    const habits = memberHabits(
      [visit("1", "2026-10-03"), visit("2", "2026-10-03"), visit("3", "2026-10-17")],
      categories,
    );
    assert.equal(habits.visitDays, 2);
    assert.equal(habits.gapMedian, 14);
    assert.equal(habits.gapAverage, 14);
  });

  it("hari favorit, porsi akhir pekan, median jarak (jumlah genap)", () => {
    // Sab 3 Okt, Sab 10 Okt, Rab 14 Okt, Sab 24 Okt, Min 1 Nov
    const habits = memberHabits(
      ["2026-10-03", "2026-10-10", "2026-10-14", "2026-10-24", "2026-11-01"].map((date, i) =>
        visit(String(i), date),
      ),
      categories,
    );
    assert.deepEqual(habits.favoriteDays, ["Sabtu"]);
    assert.equal(habits.weekendShare, 0.8);
    // Jarak 7, 4, 10, 8 → median 7,5; rata-rata 7,25
    assert.equal(habits.gapMedian, 7.5);
    assert.equal(habits.gapAverage, 7.25);
  });

  it("hari favorit seri ditulis Senin dulu, tanpa pola bila semua hari sekali", () => {
    // Min 4 Okt, Sen 5 Okt, Min 11 Okt, Sen 12 Okt
    const tie = memberHabits(
      ["2026-10-04", "2026-10-05", "2026-10-11", "2026-10-12"].map((date, i) =>
        visit(String(i), date),
      ),
      categories,
    );
    assert.deepEqual(tie.favoriteDays, ["Senin", "Minggu"]);
    const scattered = memberHabits(
      [visit("1", "2026-10-05"), visit("2", "2026-10-07"), visit("3", "2026-10-09")],
      categories,
    );
    assert.deepEqual(scattered.favoriteDays, []);
  });

  it("kategori favorit per item: paket = Paket, kategori tak dikenal dilewati", () => {
    const habits = memberHabits(
      [
        visit("1", "2026-10-03", [["2"], [null, true], ["9"]]),
        visit("2", "2026-10-10", [[null, true], ["2"], ["2"]]),
      ],
      categories,
    );
    assert.deepEqual(habits.favoriteCategory, { name: "Badan", count: 3 });
    assert.equal(memberHabits([visit("1", "2026-10-03")], null).favoriteCategory, null);
  });

  it("satu hari kunjungan: pola hari dan jarak belum dihitung", () => {
    const habits = memberHabits([visit("1", "2026-10-03")], categories);
    assert.equal(habits.visitDays, 1);
    assert.deepEqual(habits.favoriteDays, []);
    assert.equal(habits.weekendShare, null);
    assert.equal(habits.gapMedian, null);
    assert.deepEqual(habits.favoriteCategory, { name: "Rambut", count: 1 });
  });
});
