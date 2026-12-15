import type { Id, Sale } from "@/types/api";

export interface CommissionLine {
  itemId: Id;
  staffId: Id;
  staffName: string;
  title: string;
  /** Harga normal sebelum diskon (R-04). */
  price: number;
  percent: number;
  amount: number;
  /** R-05: menu tidak dikenal atau komisi belum diatur. */
  needsReview: boolean;
}

/**
 * Komisi stylist per item sesuai aturan SCRUM-19:
 * R-01 tarif per menu, R-02 paket pro-rata, R-03 per item, R-04 dari harga sebelum diskon,
 * R-05 menu tanpa tarif = Rp 0 + perlu review.
 *
 * Tarif diambil dari `commissionPercent` yang dikunci backend saat transaksi disimpan, jadi
 * angka di layar sukses sama dengan Rekap Komisi. Bila kosong (menu belum bertarif), ikut
 * tarif menu saat ini seperti COALESCE di laporan backend.
 */
export function saleCommissions(sale: Sale): CommissionLine[] {
  return sale.items.map((item) => {
    const base = {
      itemId: item.id,
      staffId: item.employeeId,
      staffName: item.staff?.name ?? "-",
      price: item.price,
    };
    if (item.treatmentType === "PACKAGE" && item.package) {
      const percent = item.commissionPercent;
      return {
        ...base,
        title: item.package.title,
        percent: percent ?? 0,
        amount: Math.round((item.price * (percent ?? 0)) / 100),
        needsReview: percent === null,
      };
    }
    const percent = item.commissionPercent ?? item.treatment?.staffCommissionValue ?? null;
    if (!item.treatment || percent === null)
      return {
        ...base,
        title: item.treatment?.title ?? "Menu tidak dikenal",
        percent: 0,
        amount: 0,
        needsReview: true,
      };
    return {
      ...base,
      title: item.treatment.title,
      percent,
      amount: Math.round((item.price * percent) / 100),
      needsReview: false,
    };
  });
}
