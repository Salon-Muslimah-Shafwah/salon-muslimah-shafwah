/** Rentang tanggal WIB inklusif, format YYYY-MM-DD (sama dengan query `from`/`to` backend). */
export interface Range {
  from: string;
  to: string;
}

export type Preset = "today" | "week" | "month" | "year" | "custom";

export const PRESETS: { id: Preset; label: string }[] = [
  { id: "today", label: "Hari ini" },
  { id: "week", label: "Minggu ini" },
  { id: "month", label: "Bulan ini" },
  { id: "year", label: "Tahun ini" },
  { id: "custom", label: "Custom" },
];

const DAY = 86400000;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function utc(date: string) {
  return new Date(`${date}T00:00:00Z`);
}
function iso(date: Date) {
  return date.toISOString().slice(0, 10);
}
export function addDays(date: string, days: number) {
  return iso(new Date(utc(date).getTime() + days * DAY));
}
export function isDate(value: string | null | undefined): value is string {
  return !!value && DATE.test(value) && iso(utc(value)) === value;
}
function earlier(a: string, b: string) {
  return a < b ? a : b;
}

/** Senin dari minggu ISO-8601 yang memuat `date` (minggu = Senin s.d. Minggu). */
export function isoWeekStart(date: string) {
  return addDays(date, -((utc(date).getUTCDay() + 6) % 7));
}

/** Periode berjalan sampai hari ini (tidak melewati hari ini). Minggu dimulai Senin. */
export function presetRange(preset: Exclude<Preset, "custom">, today: string): Range {
  switch (preset) {
    case "today":
      return { from: today, to: today };
    case "week":
      return { from: isoWeekStart(today), to: today };
    case "month":
      return { from: `${today.slice(0, 7)}-01`, to: today };
    case "year":
      return { from: `${today.slice(0, 4)}-01-01`, to: today };
  }
}

/** Satu bulan penuh yang memuat `date`, dipotong di hari ini. */
export function monthRange(date: string, today: string): Range {
  const start = utc(`${date.slice(0, 7)}-01`);
  const last = iso(new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0)));
  return { from: iso(start), to: earlier(last, today) };
}

export function dayCount({ from, to }: Range) {
  return Math.round((utc(to).getTime() - utc(from).getTime()) / DAY) + 1;
}

export function eachDay(range: Range) {
  return Array.from({ length: dayCount(range) }, (_, i) => addDays(range.from, i));
}

const dayMonth = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
const dayMonthYear = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

/** "2 Des 2026", "1–31 Okt 2026", "28 Sep – 4 Okt 2026", "30 Des 2025 – 2 Jan 2026". */
export function rangeLabel({ from, to }: Range) {
  if (from === to) return dayMonthYear.format(utc(from));
  if (from.slice(0, 7) === to.slice(0, 7))
    return `${Number(from.slice(8))}–${dayMonthYear.format(utc(to))}`;
  if (from.slice(0, 4) === to.slice(0, 4))
    return `${dayMonth.format(utc(from))} – ${dayMonthYear.format(utc(to))}`;
  return `${dayMonthYear.format(utc(from))} – ${dayMonthYear.format(utc(to))}`;
}

/** Perubahan persen terhadap periode lalu; null bila tidak ada pembanding. */
export function percentChange(current: number, previous: number) {
  if (!previous) return null;
  return ((current - previous) / previous) * 100;
}

/**
 * Baca periode dari query string (`?periode=bulan` atau `?dari=…&sampai=…`).
 * Nilai yang tidak valid kembali ke "Bulan ini".
 */
export function readPeriod(
  params: URLSearchParams,
  today: string,
): { preset: Preset; range: Range } {
  const from = params.get("dari");
  const to = params.get("sampai");
  if (isDate(from) && isDate(to) && from <= to) return { preset: "custom", range: { from, to } };
  const preset = (Object.keys(QUERY) as Exclude<Preset, "custom">[]).find(
    (key) => QUERY[key] === params.get("periode"),
  );
  const chosen = preset ?? "month";
  return { preset: chosen, range: presetRange(chosen, today) };
}

const QUERY: Record<Exclude<Preset, "custom">, string> = {
  today: "hari",
  week: "minggu",
  month: "bulan",
  year: "tahun",
};

export function periodParams(preset: Preset, range?: Range): Record<string, string> {
  if (preset === "custom" && range) return { dari: range.from, sampai: range.to };
  return { periode: QUERY[preset === "custom" ? "month" : preset] };
}
