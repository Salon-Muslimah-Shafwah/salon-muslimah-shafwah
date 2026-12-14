import { APPOINTMENT_SLOTS } from "./rules.js";

/** Kuota awal bila baris pengaturan belum ada; nilai sebenarnya diatur admin di halaman Reservasi. */
export const DEFAULT_SLOT_CAPACITY = 3;
/** Jumat salon buka 09.30, jadi booking pertama pukul 10.00. */
const FRIDAY_FIRST_SLOT = "10:00";
/**
 * Formulir publik: paling lambat 60 menit sebelum jamnya, supaya admin sempat mengonfirmasi.
 * Pukul 10.23 jam 11.00 sudah tertutup dan yang terdekat jam 12.00. Kasir tidak dibatasi.
 */
export const PUBLIC_LEAD_MINUTES = 60;

/**
 * PASSED = jamnya sudah lewat, SOON = belum lewat tapi terlalu dekat untuk dipesan online,
 * CLOSED = ditutup admin, FULL = kuota habis, LAST = tinggal satu tempat, OPEN = masih longgar.
 */
export type SlotState = "OPEN" | "LAST" | "FULL" | "CLOSED" | "SOON" | "PASSED";
export type DayState = "OPEN" | "ALMOST" | "FULL" | "CLOSED" | "PASSED";

export interface Closure {
  date: string;
  /** null = seharian */
  time: string | null;
}
export interface Booking {
  date: string;
  time: string;
  staffId: bigint | null;
}

export function slotsFor(date: string): string[] {
  const friday = new Date(`${date}T00:00:00Z`).getUTCDay() === 5;
  return APPOINTMENT_SLOTS.filter((slot) => !friday || slot >= FRIDAY_FIRST_SLOT);
}

/** Booking pukul 10.15 atau 10.45 memakai kuota jam 10.00. */
export function slotHour(time: string) {
  return `${time.slice(0, 2)}:00`;
}

const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

/** Sisa waktu sampai `time` kurang dari `leadMinutes`; keduanya jam di hari yang sama. */
export function tooSoon(time: string, now: string, leadMinutes: number) {
  return minutes(time) - minutes(now) < leadMinutes;
}

export function slotState(slot: {
  passed: boolean;
  soon: boolean;
  closed: boolean;
  used: number;
  capacity: number;
}): SlotState {
  if (slot.passed) return "PASSED";
  if (slot.soon) return "SOON";
  if (slot.closed) return "CLOSED";
  const left = slot.capacity - slot.used;
  if (left <= 0) return "FULL";
  return left === 1 && slot.capacity > 1 ? "LAST" : "OPEN";
}

/** Hampir penuh bila sisa tempat di jam yang masih bisa dipesan tinggal seperempat atau kurang. */
export function dayState(slots: { state: SlotState; used: number }[], capacity: number): DayState {
  const live = slots.filter(({ state }) => !["PASSED", "SOON", "CLOSED"].includes(state));
  if (!live.length) return slots.some(({ state }) => state === "CLOSED") ? "CLOSED" : "PASSED";
  const left = live.reduce((sum, { used }) => sum + Math.max(capacity - used, 0), 0);
  if (!left) return "FULL";
  return left / (live.length * capacity) <= 0.25 ? "ALMOST" : "OPEN";
}

/** Jadwal satu tanggal dari booking yang belum dibatalkan dan penutupan di tanggal itu. */
export function buildDay(
  date: string,
  input: {
    bookings: Booking[];
    closures: Closure[];
    capacity: number;
    today: string;
    now: string;
    /** Batas pemesanan sebelum jamnya: PUBLIC_LEAD_MINUTES untuk pelanggan, 0 untuk kasir. */
    leadMinutes: number;
  },
) {
  const bookings = input.bookings.filter((booking) => booking.date === date);
  const closures = input.closures.filter((closure) => closure.date === date);
  const isToday = date === input.today;
  const slots = slotsFor(date).map((time) => {
    const taken = bookings.filter((booking) => slotHour(booking.time) === time);
    const state = slotState({
      passed: date < input.today || (isToday && time <= input.now),
      soon: isToday && tooSoon(time, input.now, input.leadMinutes),
      closed: closures.some((closure) => closure.time === null || closure.time === time),
      used: taken.length,
      capacity: input.capacity,
    });
    const busyStaff = [...new Set(taken.flatMap(({ staffId }) => (staffId ? [staffId] : [])))];
    return { time, state, used: taken.length, busyStaff };
  });
  return { date, state: dayState(slots, input.capacity), slots };
}
