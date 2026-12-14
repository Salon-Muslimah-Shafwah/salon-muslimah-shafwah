import type { Id, ScheduleDay, ScheduleMonth, ScheduleSlot } from "@/types/api";
import { shiftMonth, timeLabel } from "./appointment";

/** Teks di sel kalender; sengaja pendek supaya muat di layar 360px. */
export const DAY_STATE_LABEL: Record<ScheduleDay["state"], string> = {
  OPEN: "Kosong",
  ALMOST: "Hampir",
  FULL: "Penuh",
  CLOSED: "Tutup",
  PASSED: "Lewat",
};

export const SLOT_STATE_LABEL: Record<ScheduleSlot["state"], string> = {
  OPEN: "Kosong",
  LAST: "Sisa 1",
  FULL: "Penuh",
  CLOSED: "Tutup",
  SOON: "Terlalu dekat",
  PASSED: "Lewat",
};

/** Jadwal beberapa bulan digabung; `capacity` dan `used` hanya ada di sisi kasir. */
export interface Schedule {
  today: string;
  lastDate: string;
  capacity: number | null;
  days: Map<string, ScheduleDay>;
}

export function mergeMonths(months: ScheduleMonth[]): Schedule {
  return {
    today: months[0].today,
    lastDate: months[0].lastDate,
    capacity: months[0].capacity ?? null,
    days: new Map(months.flatMap((month) => month.days.map((day) => [day.date, day] as const))),
  };
}

/** Bulan yang dimuat dari `from` sampai `to`, misalnya ["2026-12", "2027-01"]. */
export function monthsBetween(from: string, to: string) {
  const last = to.slice(0, 7);
  const months = [from.slice(0, 7)];
  while (months[months.length - 1] < last) months.push(shiftMonth(months[months.length - 1], 1));
  return months;
}

/** "10:45" memakai kuota jam "10:00". */
export function slotHour(time: string) {
  return `${time.slice(0, 2)}:00`;
}

export function findSlot(schedule: Schedule, date: string, time: string) {
  return schedule.days.get(date)?.slots.find((slot) => slot.time === slotHour(time));
}

/** Pelanggan hanya bisa memilih hari dan jam yang masih ada tempat. */
export function dayBookable(day: ScheduleDay | undefined) {
  return day?.state === "OPEN" || day?.state === "ALMOST";
}

export function slotBookable(slot: ScheduleSlot | undefined, staffId: Id | "" = "") {
  return (
    !!slot &&
    (slot.state === "OPEN" || slot.state === "LAST") &&
    !(staffId && slot.busyStaff.includes(staffId))
  );
}

/** Penjelasan "Terlalu dekat" di bawah daftar jam; null bila tanggal itu tidak terkena batasnya. */
export function leadNotice(schedule: Schedule, date: string) {
  return schedule.days.get(date)?.slots.some((slot) => slot.state === "SOON")
    ? "Reservasi online paling lambat 1 jam sebelumnya."
    : null;
}

/** Sejumlah tanggal terdekat mulai hari ini, untuk deretan tanggal di formulir publik. */
export function nearestDays(schedule: Schedule, count: number) {
  return [...schedule.days.values()]
    .filter((day) => day.date >= schedule.today && day.date <= schedule.lastDate)
    .slice(0, count);
}

/**
 * Tanggal dan jam dari tautan (`?tanggal=…&jam=…`, misalnya kartu jam kosong di beranda). Yang sudah
 * terisi atau tidak dikenal diabaikan, jadi tautan lama tetap membuka formulir biasa.
 */
export function linkedSlot(schedule: Schedule, date: string | null, time: string | null) {
  if (!date || !dayBookable(schedule.days.get(date))) return null;
  return { date, time: time && slotBookable(findSlot(schedule, date, time)) ? slotHour(time) : "" };
}

export function firstBookableDay(schedule: Schedule) {
  return [...schedule.days.values()].find(dayBookable)?.date ?? "";
}

/** Jadwal reservasi yang sedang dipindah; tempatnya sendiri tidak ikut dihitung. */
export interface OwnSlot {
  date: string;
  time: string;
  staffId: Id | null;
}

/** Jumlah booking di satu jam, tanpa reservasi yang sedang dipindah. */
export function usedWithout(slot: ScheduleSlot, date: string, own?: OwnSlot) {
  const mine = own && own.date === date && slotHour(own.time) === slot.time;
  return Math.max((slot.used ?? 0) - (mine ? 1 : 0), 0);
}

/** Peringatan untuk kasir. Tidak menghalangi: kasir yang tahu keadaan salon. */
export function scheduleNotices(
  schedule: Schedule,
  choice: { date: string; time: string; staffId: Id | ""; staffName?: string },
  own?: OwnSlot,
): string[] {
  const day = schedule.days.get(choice.date);
  if (!day) return [];
  if (day.state === "CLOSED" && day.slots.every((slot) => slot.state === "CLOSED"))
    return ["Tanggal ini ditutup untuk reservasi."];
  if (!choice.time) return [];
  const slot = findSlot(schedule, choice.date, choice.time);
  const first = day.slots[0];
  const last = day.slots[day.slots.length - 1];
  if (!slot)
    return [
      `Di luar jam booking hari itu (${timeLabel(first.time)}–${timeLabel(last.time)}). Pastikan stylist bisa.`,
    ];
  const notices: string[] = [];
  const hour = timeLabel(slot.time);
  if (slot.state === "CLOSED") notices.push(`Jam ${hour} ditutup untuk reservasi.`);
  const used = usedWithout(slot, choice.date, own);
  if (schedule.capacity !== null && used >= schedule.capacity)
    notices.push(`Jam ${hour} sudah terisi ${used} dari ${schedule.capacity}.`);
  const ownStaff =
    own?.date === choice.date && slotHour(own.time) === slot.time && own.staffId === choice.staffId;
  if (choice.staffId && !ownStaff && slot.busyStaff.includes(choice.staffId))
    notices.push(`${choice.staffName ?? "Stylist"} sudah ada janji di jam ${hour}.`);
  return notices;
}
