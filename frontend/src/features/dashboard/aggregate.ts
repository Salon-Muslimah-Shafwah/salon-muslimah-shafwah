import type { Report, ReportSummary } from "@/types/api";
import {
  addDays,
  dayCount,
  eachDay,
  isoWeekStart,
  percentChange,
  rangeLabel,
  type Range,
} from "./period";

/** Lebih dari ±3 bulan, grafik tren dikelompokkan per bulan supaya tetap terbaca. */
export const MONTHLY_AFTER_DAYS = 92;

/** Ember waktu grafik tren dan rekap: hari, minggu ISO (Senin–Minggu), atau bulan kalender. */
export type Granularity = "day" | "week" | "month";

const GRANULARITY_QUERY: Record<Granularity, string> = {
  day: "harian",
  week: "mingguan",
  month: "bulanan",
};

export const GRANULARITY_LABELS: Record<Granularity, string> = {
  day: "Harian",
  week: "Mingguan",
  month: "Bulanan",
};

/** `?tren=harian|mingguan|bulanan`; null bila tidak ada atau tidak dikenal. */
export function readGranularity(params: URLSearchParams): Granularity | null {
  const value = params.get("tren");
  return (
    (Object.keys(GRANULARITY_QUERY) as Granularity[]).find(
      (key) => GRANULARITY_QUERY[key] === value,
    ) ?? null
  );
}

export function granularityParam(granularity: Granularity) {
  return GRANULARITY_QUERY[granularity];
}

function weekCount({ from, to }: Range) {
  return (dayCount({ from: isoWeekStart(from), to: isoWeekStart(to) }) - 1) / 7 + 1;
}

function monthCount({ from, to }: Range) {
  const [y1, m1] = from.split("-").map(Number);
  const [y2, m2] = to.split("-").map(Number);
  return (y2 - y1) * 12 + (m2 - m1) + 1;
}

/** Bawaan: harian sampai ±3 bulan, selebihnya bulanan. */
export function autoGranularity(range: Range): Granularity {
  return dayCount(range) > MONTHLY_AFTER_DAYS ? "month" : "day";
}

/**
 * Pilihan yang masuk akal untuk rentang ini: harian maks. 92 hari, mingguan bila menyentuh
 * minimal 2 minggu ISO, bulanan bila menyentuh minimal 2 bulan.
 */
export function granularityOptions(range: Range) {
  const available: Record<Granularity, string | null> = {
    day: dayCount(range) <= MONTHLY_AFTER_DAYS ? null : "Rentang lebih dari 92 hari",
    week: weekCount(range) >= 2 ? null : "Rentang kurang dari 2 minggu",
    month: monthCount(range) >= 2 ? null : "Rentang kurang dari 2 bulan",
  };
  return (Object.keys(available) as Granularity[]).map((value) => ({
    value,
    label: GRANULARITY_LABELS[value],
    disabledReason: available[value],
  }));
}

/** Pakai pilihan pengguna bila tersedia untuk rentang ini; kalau tidak, bawaan. */
export function resolveGranularity(range: Range, requested?: Granularity | null): Granularity {
  const option = granularityOptions(range).find((o) => o.value === requested);
  return option && !option.disabledReason ? option.value : autoGranularity(range);
}

export interface TrendPoint {
  key: string;
  /** Label sumbu X: "24 Okt", "Mg 9 Nov" (hari pertama minggu dalam rentang) atau "Okt". */
  label: string;
  /** Label tooltip dan tabel: "Sab, 24 Okt", "3–9 Nov 2026" atau "Oktober 2026". */
  title: string;
  /** Hari pertama dan terakhir ember, dipotong ke rentang terpilih. */
  from: string;
  to: string;
  /** Ember terpotong rentang (minggu/bulan tidak penuh). */
  partial: boolean;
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

function lastDayOfMonth(month: string) {
  const start = utc(`${month}-01`);
  return new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0))
    .toISOString()
    .slice(0, 10);
}

/**
 * Deret tren dari laporan harian, diisi 0 untuk hari tanpa transaksi. Minggu dan bulan
 * dijumlah dari hari yang sama, jadi totalnya selalu sama dengan KPI (invariansi SCRUM-25).
 */
export function trendSeries(
  report: Pick<Report, "from" | "to" | "daily" | "previousDaily" | "previousFrom">,
  requested?: Granularity | null,
) {
  const range: Range = { from: report.from, to: report.to };
  const granularity = resolveGranularity(range, requested);
  const options = granularityOptions(range);
  const current = new Map(
    report.daily.map((d) => [
      d.tanggal,
      { omzet: d.totalOmzet, transaksi: Number(d.totalTransaksi) },
    ]),
  );
  if (granularity !== "day") {
    const buckets = new Map<string, TrendPoint>();
    for (const date of eachDay(range)) {
      const key = granularity === "week" ? isoWeekStart(date) : date.slice(0, 7);
      let point = buckets.get(key);
      if (!point) {
        const start = granularity === "week" ? key : `${key}-01`;
        const end = granularity === "week" ? addDays(key, 6) : lastDayOfMonth(key);
        const from = start < range.from ? range.from : start;
        const to = end > range.to ? range.to : end;
        point = {
          key,
          label:
            granularity === "week"
              ? `Mg ${axisDay.format(utc(from))}`
              : axisMonth.format(utc(start)),
          title:
            granularity === "week" ? rangeLabel({ from, to }) : tooltipMonth.format(utc(start)),
          from,
          to,
          partial: from !== start || to !== end,
          omzet: 0,
          transaksi: 0,
          previous: null,
          weekend: false,
        };
        buckets.set(key, point);
      }
      const day = current.get(date);
      point.omzet += day?.omzet ?? 0;
      point.transaksi += day?.transaksi ?? 0;
    }
    return { granularity, options, points: [...buckets.values()] };
  }
  const previous = new Map(report.previousDaily.map((d) => [d.tanggal, d.totalOmzet]));
  const points = eachDay(range).map((date, i): TrendPoint => {
    const weekday = utc(date).getUTCDay();
    return {
      key: date,
      label: axisDay.format(utc(date)),
      title: tooltipDay.format(utc(date)),
      from: date,
      to: date,
      partial: false,
      omzet: current.get(date)?.omzet ?? 0,
      transaksi: current.get(date)?.transaksi ?? 0,
      previous: previous.get(addDays(report.previousFrom, i)) ?? 0,
      weekend: weekday === 0 || weekday === 6,
    };
  });
  return { granularity, options, points };
}

/** Rekap per periode mengikuti grafik; grafik harian direkap per minggu. */
export function recapGranularity(chart: Granularity): Granularity {
  return chart === "day" ? "week" : chart;
}

/**
 * Baris rekap per periode: transaksi, omzet, rata-rata, dan pertumbuhan terhadap baris
 * sebelumnya. Pertumbuhan dikosongkan untuk baris pertama, ember tidak penuh (baris ini atau
 * sebelumnya), dan omzet sebelumnya 0, supaya tidak membandingkan periode yang tidak setara.
 */
export function periodRows(points: TrendPoint[]) {
  const rows = points.map((point, i) => {
    const before = points[i - 1];
    const comparable = before && !point.partial && !before.partial;
    return {
      key: point.key,
      title: point.title,
      from: point.from,
      to: point.to,
      partial: point.partial,
      transaksi: point.transaksi,
      omzet: point.omzet,
      average: point.transaksi ? Math.round(point.omzet / point.transaksi) : 0,
      growth: comparable ? percentChange(point.omzet, before.omzet) : null,
    };
  });
  const transaksi = rows.reduce((sum, row) => sum + row.transaksi, 0);
  const omzet = rows.reduce((sum, row) => sum + row.omzet, 0);
  return {
    rows,
    total: { transaksi, omzet, average: transaksi ? Math.round(omzet / transaksi) : 0 },
  };
}

/** Pendapatan salon setelah dikurangi komisi stylist (omzet bersih − komisi, SCRUM-25). */
export function netAfterCommission(summary: Pick<ReportSummary, "omzet" | "komisi">) {
  return summary.omzet - summary.komisi;
}

/**
 * Rasio komisi terhadap omzet kotor (harga item sebelum diskon voucher), sesuai definisi
 * SCRUM-25. Omzet kotor = jumlah omzet dikerjakan semua stylist. Null bila belum ada item.
 */
export function commissionRatio(komisi: number, staff: Pick<Report["staff"][number], "omzet">[]) {
  const gross = staff.reduce((sum, s) => sum + s.omzet, 0);
  return gross ? (komisi / gross) * 100 : null;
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

/**
 * Porsi metode bayar menurut omzet (uang yang benar-benar masuk), plus porsi transaksi.
 * Tunai, QRIS, dan Transfer selalu tampil walau 0, supaya urutan dan warna tidak berpindah.
 */
export function paymentSlices(payments: Report["payments"]) {
  const known = Object.keys(PAYMENT_LABELS);
  const rows = [
    ...known.map(
      (metode) => payments.find((p) => p.metode === metode) ?? { metode, transaksi: 0, omzet: 0 },
    ),
    ...payments.filter((p) => !known.includes(p.metode)),
  ].map((p) => ({ ...p, label: PAYMENT_LABELS[p.metode] ?? p.metode }));
  const transaksi = rows.reduce((sum, p) => sum + p.transaksi, 0);
  return withShare(rows, (p) => p.omzet).map((p) => ({
    ...p,
    transaksiPercent: transaksi ? (p.transaksi / transaksi) * 100 : 0,
  }));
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
