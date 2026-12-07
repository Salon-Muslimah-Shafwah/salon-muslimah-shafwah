import { shortCategory } from "@/features/dashboard/aggregate";
import { receiptNumber } from "@/features/kasir/receipt";
import type { Id, PaymentMethod, TreatmentHistoryItem } from "@/types/api";

export interface VisitItem {
  id: Id;
  title: string;
  staffName: string;
  price: number;
  /** Kategori menu (paket: kategori paket); null bila tidak diketahui. */
  categoryId: Id | null;
  isPackage: boolean;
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
      categoryId: (item.package ? item.package.categoryId : item.treatment?.categoryId) ?? null,
      isPackage: item.treatmentType === "PACKAGE",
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

const DAY_NAMES = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
/** Urutan tampil hari favorit yang seri: Senin dulu, Minggu terakhir. */
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];
const DAY_MS = 24 * 60 * 60 * 1000;

const weekday = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();

function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export interface MemberHabits {
  /** Jumlah tanggal berbeda member datang (beberapa transaksi di hari yang sama = satu). */
  visitDays: number;
  /** Hari yang paling sering didatangi (maks. 2 bila seri); kosong bila belum ada pola. */
  favoriteDays: string[];
  /** Porsi hari kunjungan yang jatuh di Sabtu/Minggu, 0–1. */
  weekendShare: number | null;
  /** Median dan rata-rata jarak antar hari kunjungan, dalam hari. */
  gapMedian: number | null;
  gapAverage: number | null;
  /** Kategori dengan item terbanyak; paket dihitung sebagai "Paket". */
  favoriteCategory: { name: string; count: number } | null;
}

/**
 * Kebiasaan kunjungan member, dengan definisi yang sama seperti notebook RFM SCRUM-24:
 * kunjungan = tanggal WIB unik. Pola hari dan jarak baru dihitung mulai 2 hari kunjungan.
 */
export function memberHabits(visits: Visit[], categories: Map<Id, string> | null): MemberHabits {
  const days = [...new Set(visits.map((visit) => visit.date.slice(0, 10)))].sort();
  const enough = days.length >= 2;

  let favoriteDays: string[] = [];
  if (enough) {
    const counts = new Map<number, number>();
    for (const day of days) counts.set(weekday(day), (counts.get(weekday(day)) ?? 0) + 1);
    const max = Math.max(...counts.values());
    const top = DAY_ORDER.filter((day) => counts.get(day) === max);
    // Hari favorit baru berarti bila sedikitnya dua kunjungan jatuh di hari itu dan tidak lebih
    // dari dua hari yang seri.
    if (max >= 2 && top.length <= 2) favoriteDays = top.map((day) => DAY_NAMES[day]);
  }

  const gaps = days
    .slice(1)
    .map((day, i) => Math.round((Date.parse(day) - Date.parse(days[i])) / DAY_MS));

  let favoriteCategory: MemberHabits["favoriteCategory"] = null;
  if (categories) {
    const counts = new Map<string, number>();
    for (const item of visits.flatMap((visit) => visit.items)) {
      const name = item.isPackage
        ? "Paket"
        : item.categoryId && categories.has(item.categoryId)
          ? shortCategory(categories.get(item.categoryId)!)
          : null;
      if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    favoriteCategory = top(counts, 1)[0] ?? null;
  }

  return {
    visitDays: days.length,
    favoriteDays,
    weekendShare: enough
      ? days.filter((day) => [0, 6].includes(weekday(day))).length / days.length
      : null,
    gapMedian: enough ? median(gaps) : null,
    gapAverage: enough ? gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length : null,
    favoriteCategory,
  };
}
