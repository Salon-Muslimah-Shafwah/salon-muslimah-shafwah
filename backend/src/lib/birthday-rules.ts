import type { MemberVoucher } from "@prisma/client";
import { addDays, BIRTH_DATE_LOCK_DAYS } from "./rules.js";

/**
 * Aturan voucher ulang tahun member (keputusan Owner 2026-12-11, dasar SCRUM-23), tanpa database:
 * 1. Hanya member, maksimal satu voucher per siklus tahunan.
 * 2. Masa voucher mulai hari ultah selama `validityDays` hari (template: 30 hari).
 * 3. Tanggal lahir yang baru diisi (saat daftar, jadi member, atau menyusul) dan ultah tahun
 *    ini sudah lewat: voucher langsung terbit hari itu.
 * 4. Tanpa tanggal lahir: masa voucher mulai di ulang tahun keanggotaan, mulai tahun kedua.
 * Siklus sebuah voucher = tahun awal masa berlakunya.
 */
export type Day = string;
export type Basis = "birthday" | "anniversary";
export interface BasisDates {
  birthDate: Day | null;
  memberSince: Day | null;
}
export interface VoucherWindow {
  cycle: number;
  start: Day;
  end: Day;
}
export interface BirthdayPlan {
  basis: Basis | null;
  /** Masa voucher yang sedang berjalan dan belum diambil. */
  window: VoucherWindow | null;
  /** Awal masa voucher berikutnya yang belum diambil, setelah hari ini. */
  next: Day | null;
}

const DAY = 86_400_000;
const toDay = (date: Date) => date.toISOString().slice(0, 10);
const isLeap = (year: number) => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

/** Peringatan `date` di tahun `year`; 29 Feb diperingati 28 Feb di tahun biasa. */
export function anniversaryIn(date: Day, year: number): Day {
  const monthDay = date.slice(5, 10);
  return `${year}-${monthDay === "02-29" && !isLeap(year) ? "02-28" : monthDay}`;
}

/** Awal masa voucher di tahun `year`: hari ultah, atau ulang tahun keanggotaan bila tanpa tanggal lahir. */
export function triggerIn(dates: BasisDates, year: number): { basis: Basis; start: Day } | null {
  if (!dates.memberSince) return null;
  if (dates.birthDate) return { basis: "birthday", start: anniversaryIn(dates.birthDate, year) };
  if (year > Number(dates.memberSince.slice(0, 4)))
    return { basis: "anniversary", start: anniversaryIn(dates.memberSince, year) };
  return null;
}

/** Siklus voucher = tahun awal masa berlaku (voucher lama: tahun diterbitkan). */
export function voucherCycle(
  voucher: Pick<MemberVoucher, "assignedAt" | "expiresAt" | "snapshotValidityDays">,
) {
  const start = voucher.snapshotValidityDays
    ? new Date(voucher.expiresAt.getTime() - voucher.snapshotValidityDays * DAY)
    : voucher.assignedAt;
  return start.getUTCFullYear();
}

export function planBirthdayVoucher(
  dates: BasisDates,
  today: Day,
  validityDays: number,
  claimed: ReadonlySet<number>,
): BirthdayPlan {
  const year = Number(today.slice(0, 4));
  let window: VoucherWindow | null = null;
  let next: Day | null = null;
  for (const cycle of [year - 1, year, year + 1, year + 2]) {
    const trigger = triggerIn(dates, cycle);
    if (!trigger || claimed.has(cycle)) continue;
    const end = addDays(trigger.start, validityDays - 1);
    if (trigger.start <= today && today <= end) window ??= { cycle, start: trigger.start, end };
    else if (trigger.start > today) next ??= trigger.start;
  }
  const basis = dates.memberSince ? (dates.birthDate ? "birthday" : "anniversary") : null;
  return { basis, window, next };
}

/** Tanggal lahir baru diisi dan ultah tahun ini sudah lewat: siklus tahun ini terbit sekarang. */
export function immediateCycle(dates: BasisDates, today: Day, claimed: ReadonlySet<number>) {
  if (!dates.memberSince || !dates.birthDate) return null;
  const year = Number(today.slice(0, 4));
  return anniversaryIn(dates.birthDate, year) <= today && !claimed.has(year) ? year : null;
}

/** Tanggal tanggal lahir boleh diubah lagi; null bila boleh sekarang. `now` = jam dinding WIB. */
export function birthDateLockedUntil(changedAt: Date | null, now: Date): Day | null {
  if (!changedAt) return null;
  const today = toDay(now);
  if (toDay(changedAt) === today) return null;
  const until = addDays(toDay(changedAt), BIRTH_DATE_LOCK_DAYS);
  return until > today ? until : null;
}
