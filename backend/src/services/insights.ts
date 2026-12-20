import { Prisma } from "@prisma/client";
import type { z } from "zod";
import { db } from "../db.js";
import { allow, wallTime, type Actor } from "../lib/rules.js";
import type { periodSchema } from "../lib/validation.js";
import rulesFile from "../insights/aturan_insight.json" with { type: "json" };
import { demoData } from "../lib/environment.js";
import { currentForecast, type ForecastCategory } from "./forecast.js";
import { LEGACY_CATEGORIES, period, stylistCommissions, wall } from "./reports.js";
import { summarizeSegments, type SegmentSummary } from "./rfm.js";
import { scoredMembers } from "./segments.js";

/**
 * Smart Business Insight (SCRUM-30) berbasis aturan SCRUM-21 v1.3-draft
 * (`insights/aturan_insight.json`, ambang diubah di file itu, bukan di kode).
 * Aturan retensi (INS-10/13/14) memakai segmen RFM SCRUM-24 yang dihitung ulang dari DB (`rfm.ts`).
 * Ketika API insight tim AI siap, cukup ganti loader `insights()`; bentuk respons tetap.
 * INS-08 memakai prakiraan dari `forecast.ts`; dilewati bila layanannya mati atau datanya belum cukup.
 */

const DAY = 86400000;
/** Sama dengan `isGeneralCustomer` di frontend: walk-in tanpa member tidak ikut segmentasi. */

export type InsightLevel = "peringatan" | "peluang" | "info";
export interface RuleConfig {
  id: string;
  topik: string;
  ambang: Record<string, unknown>;
  template: string;
  tindakan: string;
  aktif: boolean;
}
export interface InsightConfig {
  pengaturan: {
    min_insight: number;
    maks_insight: number;
    maks_per_topik: number;
    urutan_tingkat: string[];
    min_hari_data_valid: number;
    label_sintetis: string;
  };
  aturan: RuleConfig[];
}
export const defaultInsightConfig: InsightConfig = rulesFile;

export interface InsightMetrics {
  /** Hari terakhir jendela analisis (YYYY-MM-DD, WIB). */
  end: string;
  /** Hari ini (WIB); hari berjalan belum lengkap sehingga tidak dinilai sebagai anomali. */
  today: string;
  windowDays: number;
  /** Omzet per hari yang ada transaksinya, urut naik, mencakup jendela anomali INS-09. */
  daily: { date: string; omzet: number }[];
  revenue: { current: number; previous: number };
  topTreatments: { title: string; count: number }[];
  categories: { name: string; omzet: number; previousOmzet: number; previousItems: number }[];
  staff: { name: string; omzet: number }[];
  items: { total: number; packages: number; topPackage: string | null };
  payments: { total: number; cash: number };
  upcomingBirthdays: number;
  /** Segmen RFM member pada jendela `RFM_LOOKBACK_DAYS` hari; null bila belum ada member berkunjung. */
  segments: SegmentSummary | null;
  /** Komisi sebagai persen omzet item: jendela ini dan rata-rata beberapa bulan sebelumnya (INS-12). */
  commission: { current: number | null; previous: number | null };
  /** Prakiraan 7 hari setelah `end` per kategori (INS-08); null bila tidak tersedia. */
  forecast: ForecastCategory[] | null;
}
export interface Insight {
  id: string;
  level: InsightLevel;
  topic: string;
  headline: string;
  message: string;
  action: string;
}

const rupiah = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});
const longDate = new Intl.DateTimeFormat("id-ID", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const shortDate = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

function money(value: number) {
  return rupiah.format(value).replace(/\s/g, " ");
}
function pct(value: number, digits = 0) {
  return value.toLocaleString("id-ID", { maximumFractionDigits: digits });
}
function signed(value: number) {
  return `${value > 0 ? "+" : ""}${pct(value, 1)}`;
}
function num(rule: RuleConfig, key: string, fallback: number) {
  const value = rule.ambang[key];
  return typeof value === "number" ? value : fallback;
}
/** Nama dibandingkan tanpa spasi tepi dan tanpa membedakan huruf besar. */
function nameKey(name: string) {
  return name.trim().toLocaleLowerCase("id-ID");
}
/** Daftar nama di ambang (mis. `kecualikan_stylist`), siap dicocokkan dengan `nameKey`. */
function nameSet(rule: RuleConfig, key: string) {
  const value = rule.ambang[key];
  return new Set(
    Array.isArray(value)
      ? value.filter((item): item is string => typeof item === "string").map(nameKey)
      : [],
  );
}
function dayOf(date: string) {
  return new Date(`${date}T00:00:00Z`);
}
export function fill(template: string, values: Record<string, string | number>) {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}

type Candidate = Insight;
type Evaluator = (rule: RuleConfig, m: InsightMetrics) => Candidate[];

function insight(
  rule: RuleConfig,
  level: InsightLevel,
  headline: string,
  values: Record<string, string | number>,
  extra = "",
): Candidate {
  return {
    id: rule.id,
    level,
    topic: rule.topik,
    headline,
    message: (fill(rule.template, values) + extra).trim(),
    action: rule.tindakan,
  };
}

function windowDaily(m: InsightMetrics) {
  const start = dayOf(m.end).getTime() - (m.windowDays - 1) * DAY;
  return m.daily.filter((d) => dayOf(d.date).getTime() >= start);
}

const evaluators: Record<string, Evaluator> = {
  "INS-01": (rule, m) => {
    const topN = num(rule, "top_n", 3);
    if (windowDaily(m).length < num(rule, "min_hari_data", 14) || m.topTreatments.length < topN)
      return [];
    const top = m.topTreatments.slice(0, topN);
    const values: Record<string, string | number> = { periode_hari: m.windowDays };
    top.forEach((t, i) => {
      values[`l${i + 1}`] = t.title;
      values[`n${i + 1}`] = t.count;
    });
    return [insight(rule, "info", `Terlaris: ${top[0].title}`, values)];
  },
  "INS-02": (rule, m) => {
    if (m.revenue.previous <= 0) return [];
    const change = ((m.revenue.current - m.revenue.previous) / m.revenue.previous) * 100;
    const up = change >= num(rule, "naik_pct", 5);
    const down = change <= num(rule, "turun_pct", -5);
    const saran = up
      ? "Cari penyebabnya dan pertahankan."
      : down
        ? "Cek kategori yang turun dan jadwal stylist."
        : "Omzet relatif stabil.";
    const headline = up
      ? `Omzet naik ${pct(change, 1)}%`
      : down
        ? `Omzet turun ${pct(Math.abs(change), 1)}%`
        : "Omzet stabil";
    return [
      insight(rule, down ? "peringatan" : "info", headline, {
        periode_hari: m.windowDays,
        omzet: money(m.revenue.current),
        perubahan: signed(change),
        saran,
      }),
    ];
  },
  "INS-03": (rule, m) => {
    const days = windowDaily(m);
    const weekend = days.filter((d) => [0, 6].includes(dayOf(d.date).getUTCDay()));
    const weekday = days.filter((d) => ![0, 6].includes(dayOf(d.date).getUTCDay()));
    if (!weekend.length || !weekday.length) return [];
    const avg = (list: typeof days) => list.reduce((s, d) => s + d.omzet, 0) / list.length;
    const ratio = avg(weekend) / avg(weekday);
    if (!Number.isFinite(ratio) || ratio < num(rule, "rasio_min", 1.3)) return [];
    const selisih = Math.round((ratio - 1) * 100);
    return [insight(rule, "peluang", `Akhir pekan ±${selisih}% lebih ramai`, { selisih })];
  },
  "INS-04": (rule, m) =>
    m.categories
      .filter((c) => c.previousItems >= num(rule, "min_item_pembanding", 20) && c.previousOmzet > 0)
      .map((c) => ({ ...c, change: ((c.omzet - c.previousOmzet) / c.previousOmzet) * 100 }))
      .filter(
        (c) => c.change >= num(rule, "naik_pct", 15) || c.change <= num(rule, "turun_pct", -15),
      )
      .sort((a, b) => Math.abs(b.change) - Math.abs(a.change))
      .map((c) => {
        const up = c.change > 0;
        const persen = pct(Math.abs(c.change));
        const arah = up ? "naik" : "turun";
        return insight(rule, up ? "peluang" : "peringatan", `${c.name} ${arah} ${persen}%`, {
          kategori: c.name,
          arah,
          persen,
          saran: up
            ? "Siapkan stok dan stylist."
            : "Pertimbangkan promo atau cek harga dan kualitas layanan.",
        });
      }),
  "INS-05": (rule, m) => {
    // v1.3: pemilik (Prapti) dikeluarkan dari perbandingan karena perannya berbeda.
    const excluded = nameSet(rule, "kecualikan_stylist");
    const active = m.staff.filter((s) => s.omzet > 0 && !excluded.has(nameKey(s.name)));
    if (active.length < num(rule, "min_stylist_aktif", 3)) return [];
    const mean = active.reduce((s, x) => s + x.omzet, 0) / active.length;
    return (
      active
        .map((s) => ({ ...s, deviation: ((s.omzet - mean) / mean) * 100 }))
        .filter((s) => Math.abs(s.deviation) >= num(rule, "deviasi_pct", 25))
        .sort((a, b) => Math.abs(b.deviation) - Math.abs(a.deviation))
        // Satu stylist paling timpang saja, supaya panel tidak dipenuhi kartu stylist.
        .slice(0, 1)
        .map((s) => {
          const side = s.deviation < 0 ? "di bawah" : "di atas";
          const persen = pct(Math.abs(s.deviation));
          return insight(
            rule,
            "peringatan",
            `${s.name} ${persen}% ${side} rata-rata`,
            { stylist: s.name, persen, di_bawah_atas: side },
            " Pastikan bukan karena cuti atau jadwal.",
          );
        })
    );
  },
  "INS-06": (rule, m) => {
    if (!m.items.total || !m.items.topPackage) return [];
    const share = (m.items.packages / m.items.total) * 100;
    if (share >= num(rule, "porsi_item_max_pct", 5)) return [];
    const persen = pct(share, 1);
    return [
      insight(rule, "peluang", `Paket baru ${persen}% dari item terjual`, {
        persen,
        paket_terlaris: m.items.topPackage,
      }),
    ];
  },
  "INS-07": (rule, m) => {
    if (!m.payments.total) return [];
    const share = (m.payments.cash / m.payments.total) * 100;
    if (share < num(rule, "porsi_cash_min_pct", 60)) return [];
    const persen = pct(share);
    return [insight(rule, "peringatan", `Tunai ${persen}% dari transaksi`, { persen })];
  },
  "INS-08": (rule, m) =>
    (m.forecast ?? [])
      // Selama angka minggu lalu masih di dalam rentang prakiraan, perubahannya belum bisa dipastikan.
      .filter((c) => c.lastWeek < c.low || c.lastWeek > c.high)
      .filter((c) => c.lastWeek >= num(rule, "min_item_pembanding", 10))
      .map((c) => ({ ...c, change: ((c.items - c.lastWeek) / c.lastWeek) * 100 }))
      .filter(
        (c) => c.change >= num(rule, "naik_pct", 10) || c.change <= num(rule, "turun_pct", -10),
      )
      .sort((a, b) => Math.abs(b.change) - Math.abs(a.change))
      .slice(0, 1)
      .map((c) => {
        const up = c.change > 0;
        const persen = pct(Math.abs(c.change));
        const arah = up ? "naik" : "turun";
        return insight(
          rule,
          up ? "peluang" : "peringatan",
          `${c.name} diperkirakan ${arah} ${persen}%`,
          {
            kategori: c.name,
            arah,
            persen,
            saran: up
              ? "Siapkan bahan dan jadwal stylist."
              : "Pertimbangkan mengingatkan pelanggan lama.",
          },
        );
      }),
  "INS-09": (rule, m) => {
    const baseline = m.daily.filter((d) => d.date < m.today);
    if (baseline.length < 14) return [];
    const mean = baseline.reduce((s, d) => s + d.omzet, 0) / baseline.length;
    const sd = Math.sqrt(baseline.reduce((s, d) => s + (d.omzet - mean) ** 2, 0) / baseline.length);
    if (!sd) return [];
    const windowStart = dayOf(m.end).getTime() - (m.windowDays - 1) * DAY;
    const low = baseline
      .filter((d) => dayOf(d.date).getTime() >= windowStart)
      .filter((d) => (d.omzet - mean) / sd <= num(rule, "z_max", -2))
      .at(-1);
    if (!low) return [];
    return [
      insight(
        rule,
        "peringatan",
        `Omzet ${shortDate.format(dayOf(low.date))} jauh di bawah biasanya`,
        {
          tanggal: longDate.format(dayOf(low.date)),
          omzet: money(low.omzet),
        },
      ),
    ];
  },
  "INS-10": (rule, m) => {
    const count = m.segments?.counts["At Risk"] ?? 0;
    if (count < num(rule, "min_member", 5)) return [];
    return [insight(rule, "peluang", `${count} member berisiko pergi`, { jumlah: count })];
  },
  "INS-13": (rule, m) => {
    const count = m.segments?.counts.Potensial ?? 0;
    if (count < num(rule, "min_member", 10)) return [];
    return [insight(rule, "peluang", `${count} member masih jarang datang`, { jumlah: count })];
  },
  "INS-14": (rule, m) => {
    const s = m.segments;
    if (!s?.spend || !s.counts.Champions) return [];
    const share = (s.spendBySegment.Champions / s.spend) * 100;
    if (share < num(rule, "porsi_spend_min_pct", 30)) return [];
    const persen = pct(share, 1);
    return [
      insight(rule, "info", `Champions menyumbang ${persen}% belanja member`, {
        jumlah: s.counts.Champions,
        persen_member: pct((s.counts.Champions / s.members) * 100, 1),
        persen_spend: persen,
      }),
    ];
  },
  "INS-12": (rule, m) => {
    const { current, previous } = m.commission;
    if (current === null || previous === null) return [];
    if (current - previous <= num(rule, "selisih_poin_maks", 1)) return [];
    const persen = pct(current, 1);
    return [
      insight(rule, "peringatan", `Komisi naik ke ${persen}% dari omzet`, {
        persen,
        sebelumnya: pct(previous, 1),
      }),
    ];
  },
  "INS-11": (rule, m) => {
    if (!m.upcomingBirthdays) return [];
    const hari = num(rule, "hari_ke_depan", 7);
    return [
      insight(rule, "peluang", `${m.upcomingBirthdays} member segera berulang tahun`, {
        jumlah: m.upcomingBirthdays,
        hari,
      }),
    ];
  },
};

export function implementedRules() {
  return Object.keys(evaluators);
}

/** Terapkan aturan, urutkan peringatan > peluang > info, batasi per topik dan jumlah total. */
export function evaluateInsights(metrics: InsightMetrics, config = defaultInsightConfig) {
  const settings = config.pengaturan;
  const activeDays = windowDaily(metrics).length;
  if (activeDays < settings.min_hari_data_valid)
    return { insufficientData: true, activeDays, items: [] as Insight[] };
  const rank = (level: string) => {
    const index = settings.urutan_tingkat.indexOf(level);
    return index < 0 ? settings.urutan_tingkat.length : index;
  };
  const candidates = config.aturan
    .filter((rule) => rule.aktif && evaluators[rule.id])
    .flatMap((rule) => evaluators[rule.id](rule, metrics))
    .map((item, order) => ({ item, order }))
    .sort((a, b) => rank(a.item.level) - rank(b.item.level) || a.order - b.order)
    .map(({ item }) => item);
  const perTopic = new Map<string, number>();
  const items: Insight[] = [];
  for (const item of candidates) {
    const used = perTopic.get(item.topic) ?? 0;
    if (used >= settings.maks_per_topik) continue;
    perTopic.set(item.topic, used + 1);
    items.push(item);
    if (items.length >= settings.maks_insight) break;
  }
  return { insufficientData: false, activeDays, items };
}

function ruleNumber(config: InsightConfig, id: string, key: string, fallback: number) {
  const rule = config.aturan.find((r) => r.id === id);
  return rule ? num(rule, key, fallback) : fallback;
}

function upcomingMonthDays(today: Date, days: number) {
  return Array.from({ length: days + 1 }, (_, i) =>
    new Date(today.getTime() + i * DAY).toISOString().slice(5, 10),
  );
}

function commissionRatio(rows: { omzet: number; komisi: number }[]) {
  const omzet = rows.reduce((sum, row) => sum + row.omzet, 0);
  return omzet > 0 ? (rows.reduce((sum, row) => sum + row.komisi, 0) / omzet) * 100 : null;
}

export async function insights(actor: Actor, filters: z.infer<typeof periodSchema>) {
  allow(actor, ["OWNER"]);
  const config = defaultInsightConfig;
  const windowDays = ruleNumber(config, "INS-02", "periode_hari", 30);
  const anomalyDays = ruleNumber(config, "INS-09", "jendela_hari", 60);
  const birthdayDays = ruleNumber(config, "INS-11", "hari_ke_depan", 7);
  const commissionMonths = ruleNumber(config, "INS-12", "rata_rata_bulan", 3);
  const today = new Date(`${wallTime().toISOString().slice(0, 10)}T00:00:00Z`);
  // Hari berjalan belum lengkap: kalau ikut dihitung, pagi hari omzet selalu tampak turun.
  const end = new Date(Math.min(period(filters).end.getTime(), today.getTime()));
  const windowStart = new Date(end.getTime() - windowDays * DAY);
  const previousStart = new Date(windowStart.getTime() - windowDays * DAY);
  const dailyStart = new Date(end.getTime() - Math.max(anomalyDays, 2 * windowDays) * DAY);
  const anomalyStart = new Date(end.getTime() - anomalyDays * DAY);
  const commissionStart = new Date(windowStart.getTime() - commissionMonths * 30 * DAY);

  const [
    daily,
    treatments,
    categories,
    staff,
    items,
    topPackage,
    payments,
    birthdays,
    members,
    commissionNow,
    commissionBefore,
    prediction,
  ] = await Promise.all([
    db.$queryRaw<{ date: string; omzet: number }[]>`
        SELECT date::date::text AS date, SUM(actual_price)::float8 AS omzet
        FROM customer_transaction WHERE date >= ${wall(dailyStart)} AND date < ${wall(end)}
        GROUP BY date::date ORDER BY date::date`,
    db.$queryRaw<{ title: string; count: number }[]>(Prisma.sql`
        SELECT t.title, COUNT(*)::int AS count
        FROM customer_transaction_item i JOIN treatment t ON t.id = i.treatment_id JOIN customer_transaction c ON c.id = i.transaction_id
        WHERE c.date >= ${wall(windowStart)} AND c.date < ${wall(end)} AND (t.category_id IS NULL OR t.category_id NOT IN ${LEGACY_CATEGORIES})
        GROUP BY t.title ORDER BY COUNT(*) DESC, t.title LIMIT 5`),
    db.$queryRaw<
      { name: string; omzet: number; previousOmzet: number; previousItems: number }[]
    >(Prisma.sql`
        SELECT CASE WHEN i.treatment_type = 'PACKAGE' THEN 'Paket' ELSE COALESCE(tc.title, 'Tanpa kategori') END AS name,
          COALESCE(SUM(i.price) FILTER (WHERE c.date >= ${wall(windowStart)}), 0)::float8 AS omzet,
          COALESCE(SUM(i.price) FILTER (WHERE c.date < ${wall(windowStart)}), 0)::float8 AS "previousOmzet",
          COUNT(*) FILTER (WHERE c.date < ${wall(windowStart)})::int AS "previousItems"
        FROM customer_transaction_item i
        JOIN customer_transaction c ON c.id = i.transaction_id
        LEFT JOIN treatment t ON t.id = i.treatment_id
        LEFT JOIN treatment_category tc ON tc.id = t.category_id
        WHERE c.date >= ${wall(previousStart)} AND c.date < ${wall(end)} AND (t.category_id IS NULL OR t.category_id NOT IN ${LEGACY_CATEGORIES})
        GROUP BY 1`),
    db.$queryRaw<{ name: string; omzet: number }[]>`
        SELECT s.name, SUM(i.price)::float8 AS omzet
        FROM customer_transaction_item i JOIN customer_transaction c ON c.id = i.transaction_id JOIN staff s ON s.id = i.employee_id
        WHERE c.date >= ${wall(windowStart)} AND c.date < ${wall(end)}
        GROUP BY s.id, s.name`,
    db.$queryRaw<{ total: number; packages: number }[]>`
        SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE i.treatment_type = 'PACKAGE')::int AS packages
        FROM customer_transaction_item i JOIN customer_transaction c ON c.id = i.transaction_id
        WHERE c.date >= ${wall(windowStart)} AND c.date < ${wall(end)}`,
    db.$queryRaw<{ title: string }[]>`
        SELECT p.title FROM treatment_package p
        LEFT JOIN customer_transaction_item i ON i.treatment_package_id = p.id
        LEFT JOIN customer_transaction c ON c.id = i.transaction_id AND c.date < ${wall(end)}
        WHERE p.active
        GROUP BY p.id, p.title
        ORDER BY COUNT(c.id) FILTER (WHERE c.date >= ${wall(windowStart)}) DESC, COUNT(c.id) DESC, p.id LIMIT 1`,
    db.$queryRaw<{ total: number; cash: number }[]>`
        SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE payment_method = 'CASH')::int AS cash
        FROM customer_transaction WHERE date >= ${wall(windowStart)} AND date < ${wall(end)}`,
    db.$queryRaw<{ count: number }[]>`
        SELECT COUNT(*)::int AS count FROM customer
        WHERE member_until >= ${today.toISOString().slice(0, 10)}::date AND birth_date IS NOT NULL
          AND to_char(birth_date, 'MM-DD') = ANY(${upcomingMonthDays(today, birthdayDays)})`,
    scoredMembers(end),
    stylistCommissions({ start: windowStart, end }),
    stylistCommissions({ start: commissionStart, end: windowStart }),
    // Prakiraan hanya pelengkap: bila layanannya mati, wawasan lain tetap tampil.
    currentForecast().catch(() => null),
  ]);

  const toDay = (date: Date) => date.toISOString().slice(0, 10);
  const metrics: InsightMetrics = {
    end: toDay(new Date(end.getTime() - DAY)),
    today: toDay(today),
    windowDays,
    daily: daily.filter((d) => d.date >= toDay(anomalyStart)),
    revenue: {
      current: daily.filter((d) => d.date >= toDay(windowStart)).reduce((s, d) => s + d.omzet, 0),
      previous: daily
        .filter((d) => d.date >= toDay(previousStart) && d.date < toDay(windowStart))
        .reduce((s, d) => s + d.omzet, 0),
    },
    topTreatments: treatments,
    categories,
    staff,
    items: { ...items[0], topPackage: topPackage[0]?.title ?? null },
    payments: payments[0],
    upcomingBirthdays: birthdays[0].count,
    segments: members.members.length ? summarizeSegments(members.members) : null,
    commission: {
      current: commissionRatio(commissionNow),
      previous: commissionRatio(commissionBefore),
    },
    // Untuk periode lampau, "minggu depan"-nya sudah lewat.
    forecast:
      prediction?.ready && prediction.to === toDay(new Date(end.getTime() - DAY))
        ? prediction.categories
        : null,
  };
  const result = evaluateInsights(metrics, config);
  return {
    generatedAt: new Date().toISOString(),
    from: toDay(windowStart),
    to: metrics.end,
    label: demoData() ? config.pengaturan.label_sintetis : "",
    minDays: config.pengaturan.min_hari_data_valid,
    ...result,
  };
}
