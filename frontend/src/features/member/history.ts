import { receiptNumber } from "@/features/kasir/receipt";
import type { Id, PaymentMethod, TreatmentHistoryItem } from "@/types/api";

export interface VisitItem {
  id: Id;
  title: string;
  staffName: string;
  price: number;
}

export interface Visit {
  transactionId: Id;
  number: string;
  date: string;
  total: number;
  discount: number;
  method: PaymentMethod;
  source: string | null;
  items: VisitItem[];
}

/** Sumber kunjungan dari catatan transaksi ("Sumber: Walk-in"). */
export function visitSource(notes: string | null) {
  const match = /Sumber:\s*([^\n·]+)/i.exec(notes ?? "");
  return match ? match[1].trim() : null;
}

/** Kelompokkan item riwayat per transaksi (satu transaksi = satu kunjungan), urutan dipertahankan. */
export function groupVisits(items: TreatmentHistoryItem[]): Visit[] {
  const visits = new Map<Id, Visit>();
  for (const item of items) {
    const { transaction } = item;
    let visit = visits.get(transaction.id);
    if (!visit) {
      visit = {
        transactionId: transaction.id,
        number: receiptNumber(transaction),
        date: transaction.date,
        total: transaction.actualPrice,
        discount: transaction.voucherDiscountAmount,
        method: transaction.paymentMethod,
        source: visitSource(transaction.notes),
        items: [],
      };
      visits.set(transaction.id, visit);
    }
    visit.items.push({
      id: item.id,
      title: item.package?.title ?? item.treatment?.title ?? "Menu tidak dikenal",
      staffName: item.staff?.name ?? "-",
      price: item.price,
    });
  }
  return [...visits.values()];
}

function top(counts: Map<string, number>, limit = 3) {
  return [...counts]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "id"))
    .slice(0, limit);
}

/** Statistik member dari riwayat: total belanja, rata-rata, menu favorit, stylist langganan. */
export function memberStats(visits: Visit[]) {
  const totalSpent = visits.reduce((sum, visit) => sum + visit.total, 0);
  const menus = new Map<string, number>();
  const stylists = new Map<string, number>();
  for (const visit of visits) {
    for (const item of visit.items) menus.set(item.title, (menus.get(item.title) ?? 0) + 1);
    // Stylist dihitung per kunjungan, bukan per item.
    for (const name of new Set(visit.items.map((item) => item.staffName)))
      stylists.set(name, (stylists.get(name) ?? 0) + 1);
  }
  return {
    visits: visits.length,
    totalSpent,
    average: visits.length ? Math.round(totalSpent / visits.length) : 0,
    favoriteMenus: top(menus),
    favoriteStylists: top(stylists),
  };
}
