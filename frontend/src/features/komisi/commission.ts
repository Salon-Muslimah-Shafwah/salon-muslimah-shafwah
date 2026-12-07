import { shortCategory } from "@/features/dashboard/aggregate";
import type { CommissionCategory, CommissionItem, CommissionStylist, Id } from "@/types/api";

const percent = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 });

/** "10%", "5–10%"; "—" bila tidak ada tarif. */
export function tarifLabel(min: number | null, max: number | null) {
  if (min === null || max === null) return "—";
  return min === max ? `${percent.format(min)}%` : `${percent.format(min)}–${percent.format(max)}%`;
}

/** Tarif yang ditampilkan per baris rincian: paket masih asumsi kerja, item tanpa tarif ditahan. */
export function categoryTarif(row: CommissionCategory) {
  if (row.review) return "ditahan";
  const label = tarifLabel(row.tarifMin, row.tarifMax);
  return row.kategori === "Paket" ? `${label} (sementara)` : label;
}

export function categoryName(row: CommissionCategory) {
  return row.review ? "Perlu review" : shortCategory(row.kategori);
}

export interface CommissionTotals {
  item: number;
  omzet: number;
  komisi: number;
  perluReview: number;
}

export function commissionTotals(rows: Omit<CommissionStylist, "id" | "nama">[]): CommissionTotals {
  return rows.reduce<CommissionTotals>(
    (total, row) => ({
      item: total.item + row.item,
      omzet: total.omzet + row.omzet,
      komisi: total.komisi + row.komisi,
      perluReview: total.perluReview + row.perluReview,
    }),
    { item: 0, omzet: 0, komisi: 0, perluReview: 0 },
  );
}

/** Rincian satu stylist, omzet terbesar dulu; baris "Perlu review" selalu terakhir. */
export function stylistCategories(categories: CommissionCategory[], staffId: Id) {
  return categories
    .filter((row) => row.staffId === staffId)
    .sort((a, b) => Number(a.review) - Number(b.review) || b.omzet - a.omzet);
}

/** Baris slip komisi: "Rambut (10%)" → Rp 289.300. */
export function slipRows(rows: CommissionCategory[]) {
  return rows.map((row) => ({
    key: `${row.kategori}-${row.review}`,
    label: row.review
      ? `Perlu review (${row.item} item, ditahan)`
      : `${shortCategory(row.kategori)} (${categoryTarif(row).replace(" (sementara)", ", sementara")})`,
    komisi: row.komisi,
  }));
}

/** Jam dinding "YYYY-MM-DDTHH:MM:SS" → "20.47". */
export function itemTime(tanggal: string) {
  return tanggal.slice(11, 16).replace(":", ".");
}

/** Komisi sebagai persen omzet, untuk keterangan kartu. */
export function shareOf(part: number, whole: number) {
  return whole ? `${percent.format((part / whole) * 100)}%` : "0%";
}

/** Item dari menu tanpa tarif komisi (ditahan Rp 0) yang perlu dicek Owner. */
export function reviewItems(items: CommissionItem[]) {
  return items.filter((item) => item.persen === null);
}

/**
 * Stylist yang dibuka saat Owner menekan "Tampilkan item": tetap stylist yang sedang dipilih
 * bila ia punya item perlu review, selain itu stylist dengan item perlu review terbanyak.
 */
export function firstReviewStylist(
  stylists: Pick<CommissionStylist, "id" | "perluReview">[],
  currentId: Id | null,
): Id | null {
  const current = stylists.find((stylist) => stylist.id === currentId);
  if (current && current.perluReview > 0) return current.id;
  const top = stylists.reduce<(typeof stylists)[number] | null>(
    (best, stylist) =>
      stylist.perluReview > 0 && (!best || stylist.perluReview > best.perluReview) ? stylist : best,
    null,
  );
  return top?.id ?? null;
}
