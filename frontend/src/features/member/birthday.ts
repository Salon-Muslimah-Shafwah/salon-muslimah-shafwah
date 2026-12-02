/** Rentang "ulang tahun minggu ini": 7 hari sebelum sampai 7 hari sesudah hari ini. */
export const BIRTHDAY_WINDOW_DAYS = 7;
const DAY = 86_400_000;

/** Tanggal hari ini di Asia/Jakarta sebagai YYYY-MM-DD. */
export function todayJakarta(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

function parts(ymd: string) {
  const [year, month, day] = ymd.slice(0, 10).split("-").map(Number);
  return { year, month, day };
}

function isLeap(year: number) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/** Ulang tahun pada tahun tertentu; 29 Feb dirayakan 28 Feb di tahun non-kabisat. */
function birthdayIn(year: number, month: number, day: number) {
  return Date.UTC(year, month - 1, month === 2 && day === 29 && !isLeap(year) ? 28 : day);
}

/**
 * Selisih hari ke ulang tahun terdekat dari `today`.
 * 0 = hari ini, positif = akan datang, negatif = sudah lewat.
 */
export function birthdayOffset(birthDate: string, today: string) {
  const { month, day } = parts(birthDate);
  const now = parts(today);
  const base = Date.UTC(now.year, now.month - 1, now.day);
  return [now.year - 1, now.year, now.year + 1]
    .map((year) => Math.round((birthdayIn(year, month, day) - base) / DAY))
    .reduce((best, offset) => (Math.abs(offset) < Math.abs(best) ? offset : best));
}

export function isBirthdaySoon(birthDate: string | null | undefined, today: string) {
  return !!birthDate && Math.abs(birthdayOffset(birthDate, today)) <= BIRTHDAY_WINDOW_DAYS;
}

/** Ulang tahun dalam 0..`days` hari ke depan (untuk filter daftar member). */
export function isBirthdayUpcoming(birthDate: string | null | undefined, today: string, days = 7) {
  if (!birthDate) return false;
  const offset = birthdayOffset(birthDate, today);
  return offset >= 0 && offset <= days;
}

/** Bulan (1–12) yang dicakup hari ini s.d. `days` hari ke depan, untuk filter birthdayMonth API. */
export function upcomingMonths(today: string, days = 7) {
  const { year, month, day } = parts(today);
  const start = Date.UTC(year, month - 1, day);
  const months = new Set<number>();
  for (let i = 0; i <= days; i++) months.add(new Date(start + i * DAY).getUTCMonth() + 1);
  return [...months];
}

const dayMonth = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
const dayMonthLong = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});

/** "2 Des" */
export function formatBirthday(birthDate: string, long = false) {
  const { month, day } = parts(birthDate);
  const date = new Date(Date.UTC(2000, month - 1, day));
  return (long ? dayMonthLong : dayMonth).format(date);
}

/** "Hari ini", "Besok", "3 hari lagi", "2 hari lalu". */
export function birthdayRelative(offset: number) {
  if (offset === 0) return "hari ini";
  if (offset === 1) return "besok";
  if (offset === -1) return "kemarin";
  return offset > 0 ? `${offset} hari lagi` : `${-offset} hari lalu`;
}
