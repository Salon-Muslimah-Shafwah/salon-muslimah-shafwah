import type { Report } from "@/types/api";
import { addDays, dayCount, eachDay, type Range } from "./period";

/** Lebih dari ±3 bulan, grafik tren dikelompokkan per bulan supaya tetap terbaca. */
export const MONTHLY_AFTER_DAYS = 92;

export interface TrendPoint {
  key: string;
  /** Label sumbu X: "24 Okt" atau "Okt". */
  label: string;
  /** Label tooltip: "Sab, 24 Okt" atau "Oktober 2026". */
  title: string;
  omzet: number;
  transaksi: number;
  /** Omzet hari yang sejajar di periode lalu (hanya mode harian). */
  previous: number | null;
  weekend: boolean;
}

const axisDay = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
const tooltipDay = new Intl.DateTimeFormat("id-ID", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
const axisMonth = new Intl.DateTimeFormat("id-ID", { month: "short", timeZone: "UTC" });
const tooltipMonth = new Intl.DateTimeFormat("id-ID", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const utc = (date: string) => new Date(`${date}T00:00:00Z`);

export function trendSeries(
  report: Pick<Report, "from" | "to" | "daily" | "previousDaily" | "previousFrom">,
) {
  const range: Range = { from: report.from, to: report.to };
  const current = new Map(
    report.daily.map((d) => [
      d.tanggal,
      { omzet: d.totalOmzet, transaksi: Number(d.totalTransaksi) },
    ]),
  );
  if (dayCount(range) > MONTHLY_AFTER_DAYS) {
    const months = new Map<string, TrendPoint>();
    for (const date of eachDay(range)) {
      const key = date.slice(0, 7);
      const point = months.get(key) ?? {
        key,
        label: axisMonth.format(utc(`${key}-01`)),
        title: tooltipMonth.format(utc(`${key}-01`)),
        omzet: 0,
        transaksi: 0,
        previous: null,
        weekend: false,
      };
      const day = current.get(date);
      point.omzet += day?.omzet ?? 0;
      point.transaksi += day?.transaksi ?? 0;
      months.set(key, point);
    }
    return { granularity: "month" as const, points: [...months.values()] };
  }
  const previous = new Map(report.previousDaily.map((d) => [d.tanggal, d.totalOmzet]));
  const points = eachDay(range).map((date, i): TrendPoint => {
    const weekday = utc(date).getUTCDay();
    return {
      key: date,
      label: axisDay.format(utc(date)),
      title: tooltipDay.format(utc(date)),
      omzet: current.get(date)?.omzet ?? 0,
      transaksi: current.get(date)?.transaksi ?? 0,
      previous: previous.get(addDays(report.previousFrom, i)) ?? 0,
      weekend: weekday === 0 || weekday === 6,
    };
  });
  return { granularity: "day" as const, points };
}

export const PAYMENT_LABELS: Record<string, string> = {
  CASH: "Tunai",
  QRIS: "QRIS",
  TRANSFER: "Transfer",
};

export function withShare<T>(rows: T[], value: (row: T) => number) {
  const total = rows.reduce((sum, row) => sum + value(row), 0);
  return rows.map((row) => ({ ...row, percent: total ? (value(row) / total) * 100 : 0 }));
}

export function paymentSlices(payments: Report["payments"]) {
  return withShare(
    payments.map((p) => ({ ...p, label: PAYMENT_LABELS[p.metode] ?? p.metode })),
    (p) => p.transaksi,
  );
}

export function topMenus(treatments: Report["treatments"], limit = 6) {
  return treatments
    .map((t) => ({
      id: t.id,
      title: t.title,
      count: Number(t.totalPekerjaan),
      omzet: t.totalHarga,
    }))
    .sort((a, b) => b.count - a.count || b.omzet - a.omzet)
    .slice(0, limit);
}

/** "Perawatan Facial Acne" → "Facial Acne"; nama lengkap tetap tersedia untuk tooltip. */
export function shortCategory(name: string) {
  return name.replace(/^Perawatan\s+/i, "");
}

export function categoryRows(categories: Report["categories"]) {
  return withShare(
    categories.map((c) => ({ ...c, label: shortCategory(c.kategori) })),
    (c) => c.omzet,
  );
}

const percentFormat = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 });

/** "8,3%" */
export function formatPercent(value: number) {
  return `${percentFormat.format(value)}%`;
}

const compact = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 });

/** "Rp 35,1 jt", "Rp 850 rb" untuk label sumbu grafik. */
export function formatCompactRupiah(value: number) {
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) return `Rp ${compact.format(value / 1_000_000_000)} M`;
  if (abs >= 1_000_000) return `Rp ${compact.format(value / 1_000_000)} jt`;
  if (abs >= 1_000) return `Rp ${compact.format(value / 1_000)} rb`;
  return `Rp ${compact.format(value)}`;
}
