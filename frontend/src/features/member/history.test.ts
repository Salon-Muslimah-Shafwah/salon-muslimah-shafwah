import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { sampleSale } from "@/features/kasir/test-fixtures";
import type { TreatmentHistoryItem } from "@/types/api";
import { groupVisits, memberStats, visitSource } from "./history";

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
