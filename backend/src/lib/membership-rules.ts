import { addDays } from "./rules.js";

/**
 * Masa berlaku member (keputusan 2026-12-11), tanpa database:
 * 1. Member berlaku sampai `memberUntil` (inklusif); sehari setelahnya berakhir otomatis.
 * 2. `REMINDER_DAYS` hari terakhir berstatus "segera berakhir" supaya kasir menawarkan perpanjangan.
 * 3. Perpanjangan sebelum habis disambung dari `memberUntil`, jadi tidak ada hari yang hilang.
 *    Setelah habis, keanggotaan dimulai lagi dari hari perpanjangan.
 * Benefit member (voucher ulang tahun, nanti diskon member) hanya berlaku saat aktif.
 */
export type Day = string;
export type MembershipState = "none" | "active" | "expiring" | "expired";
export interface MembershipDates {
  memberSince: Day | null;
  memberUntil: Day | null;
}
export interface MembershipStatus {
  state: MembershipState;
  /** Sisa hari sampai `memberUntil` (0 = berakhir hari ini); null bila bukan member/berakhir. */
  daysLeft: number | null;
}
export interface MembershipPeriod {
  memberSince: Day;
  memberUntil: Day;
}

export const REMINDER_DAYS = 14;
export const DEFAULT_PERIOD_MONTHS = 12;

const DAY = 86_400_000;
const daysBetween = (from: Day, to: Day) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY);

/** Tambah bulan; tanggal yang tidak ada di bulan tujuan dijepit ke akhir bulan (31 Jan + 1 → 28/29 Feb). */
export function addMonths(day: Day, months: number): Day {
  const [year, month, date] = day.split("-").map(Number);
  const index = year * 12 + (month - 1) + months;
  const targetYear = Math.floor(index / 12);
  const targetMonth = index % 12;
  const lastDate = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  return new Date(Date.UTC(targetYear, targetMonth, Math.min(date, lastDate)))
    .toISOString()
    .slice(0, 10);
}

/** Hari terakhir periode `months` bulan yang dimulai `start`. */
export function periodEnd(start: Day, months: number): Day {
  return addDays(addMonths(start, months), -1);
}

export function membershipStatus(dates: MembershipDates, today: Day): MembershipStatus {
  if (!dates.memberSince) return { state: "none", daysLeft: null };
  // Data lama tanpa tanggal berakhir dianggap aktif (CHECK di database mencegah kasus baru).
  if (!dates.memberUntil) return { state: "active", daysLeft: null };
  const daysLeft = daysBetween(today, dates.memberUntil);
  if (daysLeft < 0) return { state: "expired", daysLeft: null };
  return { state: daysLeft < REMINDER_DAYS ? "expiring" : "active", daysLeft };
}

export function hasMemberBenefits(status: MembershipStatus) {
  return status.state === "active" || status.state === "expiring";
}

/** Periode untuk "Jadikan Member" atau mulai lagi setelah berakhir. */
export function startPeriod(today: Day, months: number): MembershipPeriod {
  return { memberSince: today, memberUntil: periodEnd(today, months) };
}

/**
 * Periode setelah perpanjangan. Masih aktif: disambung dari hari setelah `memberUntil`, tanggal
 * mulai tetap. Sudah berakhir atau bukan member: dimulai lagi dari hari ini.
 */
export function renewal(dates: MembershipDates, today: Day, months: number): MembershipPeriod {
  const status = membershipStatus(dates, today);
  if (!hasMemberBenefits(status) || !dates.memberUntil) return startPeriod(today, months);
  const next = addDays(dates.memberUntil, 1);
  return { memberSince: dates.memberSince!, memberUntil: periodEnd(next, months) };
}
