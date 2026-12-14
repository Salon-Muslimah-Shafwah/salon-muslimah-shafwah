import type { Prisma } from "@prisma/client";
import type { z } from "zod";
import { db } from "../db.js";
import {
  addDays,
  allow,
  APPOINTMENT_MAX_DAYS,
  dateValue,
  DomainError,
  jakartaParts,
  operations,
  wallTime,
  type Actor,
} from "../lib/rules.js";
import {
  buildDay,
  DEFAULT_SLOT_CAPACITY,
  PUBLIC_LEAD_MINUTES,
  slotHour,
  slotsFor,
  type Booking,
} from "../lib/schedule-rules.js";
import type {
  appointmentClosureSchema,
  appointmentMonthSchema,
  appointmentSettingsSchema,
} from "../lib/validation.js";

type Tx = Prisma.TransactionClient;
type Month = z.infer<typeof appointmentMonthSchema>;

/** Kasir boleh mencatat dan memindahkan reservasi sampai 90 hari ke depan. */
export const STAFF_MAX_DAYS = 90;
/** Penutupan boleh dipasang jauh hari (misalnya Lebaran tahun depan). */
const CLOSURE_MAX_DAYS = 365;

const toDay = (date: Date) => date.toISOString().slice(0, 10);

export function today() {
  return jakartaParts(new Date()).day;
}

/** Jam dinding WIB sekarang, "HH:MM". */
export function clock() {
  return wallTime().toISOString().slice(11, 16);
}

/** Semua yang menambah atau memindahkan booking ke satu tanggal antre di kunci yang sama. */
export async function lockDay(tx: Tx, date: string) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`appointment-day:${date}`}, 0))`;
}

async function slotCapacity(tx: Tx | typeof db = db) {
  const setting = await tx.appointmentSetting.findUnique({ where: { id: 1 } });
  return setting?.slotCapacity ?? DEFAULT_SLOT_CAPACITY;
}

function presentClosure(row: {
  id: bigint;
  date: Date;
  time: string | null;
  reason: string | null;
}) {
  return { id: row.id, date: toDay(row.date), time: row.time, reason: row.reason };
}

/** Booking yang memakai kuota (selain yang dibatalkan) dan penutupan, dari `from` sampai `to`. */
async function loadRange(tx: Tx | typeof db, from: string, to: string) {
  const range = { gte: dateValue(from), lte: dateValue(to) };
  const [rows, closures, capacity] = await Promise.all([
    tx.appointment.findMany({
      where: { visitDate: range, status: { not: "CANCELLED" } },
      select: { visitDate: true, visitTime: true, staffId: true },
    }),
    tx.appointmentClosure.findMany({
      where: { date: range },
      orderBy: [{ date: "asc" }, { time: { sort: "asc", nulls: "first" } }],
    }),
    slotCapacity(tx),
  ]);
  const bookings: Booking[] = rows.map((row) => ({
    date: toDay(row.visitDate),
    time: row.visitTime,
    staffId: row.staffId,
  }));
  return { bookings, closures: closures.map(presentClosure), capacity };
}

function monthRange(month: string) {
  const start = `${month}-01`;
  const next = new Date(`${start}T00:00:00Z`);
  next.setUTCMonth(next.getUTCMonth() + 1);
  return { start, end: addDays(toDay(next), -1) };
}

/** Jadwal tanggal yang masih bisa dipesan di satu bulan. */
async function monthDays(month: string, maxDays: number, leadMinutes: number) {
  const day = today();
  const lastDate = addDays(day, maxDays);
  const { start, end } = monthRange(month);
  const from = start > day ? start : day;
  const to = end < lastDate ? end : lastDate;
  const range = { month, today: day, now: clock(), lastDate };
  if (from > to) return { ...range, capacity: await slotCapacity(), days: [] };
  const loaded = await loadRange(db, from, to);
  const days = [];
  for (let date = from; date <= to; date = addDays(date, 1))
    days.push(buildDay(date, { ...loaded, today: day, now: range.now, leadMinutes }));
  return { ...range, capacity: loaded.capacity, days };
}

/**
 * Jadwal untuk pelanggan: hanya status tiap jam dan stylist yang sudah ada janji. Jumlah booking,
 * kuota, nama pelanggan, dan alasan penutupan tidak dikirim.
 */
export async function publicAvailability({ month }: Month) {
  const schedule = await monthDays(month, APPOINTMENT_MAX_DAYS, PUBLIC_LEAD_MINUTES);
  return {
    month: schedule.month,
    today: schedule.today,
    now: schedule.now,
    lastDate: schedule.lastDate,
    days: schedule.days.map(({ slots, ...day }) => ({
      ...day,
      slots: slots.map(({ time, state, busyStaff }) => ({ time, state, busyStaff })),
    })),
  };
}

/** Jadwal yang sama untuk kasir, ditambah jumlah terisi per jam dan batas 90 hari. */
export async function staffAvailability(actor: Actor, { month }: Month) {
  allow(actor, operations);
  return monthDays(month, STAFF_MAX_DAYS, 0);
}

/**
 * Syarat booking dari formulir publik. Dipanggil di dalam transaksi setelah `lockDay`, jadi dua
 * pelanggan tidak bisa mengambil tempat terakhir bersamaan.
 */
export async function assertSlotFree(
  tx: Tx,
  data: { date: string; time: string; staffId?: string | null },
) {
  if (!slotsFor(data.date).includes(data.time))
    throw new DomainError("Jam itu tidak tersedia di hari tersebut. Pilih jam lain.", 422);
  const { bookings, closures, capacity } = await loadRange(tx, data.date, data.date);
  if (closures.some((closure) => closure.time === null))
    throw new DomainError("Salon tutup pada tanggal itu. Pilih tanggal lain.", 409);
  if (closures.some((closure) => closure.time === data.time))
    throw new DomainError("Jam itu sedang ditutup. Pilih jam lain.", 409);
  const taken = bookings.filter((booking) => slotHour(booking.time) === data.time);
  if (taken.length >= capacity)
    throw new DomainError("Jam itu baru saja penuh. Pilih jam lain.", 409);
  if (data.staffId && taken.some((booking) => booking.staffId === BigInt(data.staffId!)))
    throw new DomainError(
      "Stylist itu sudah ada janji di jam tersebut. Pilih jam lain, stylist lain, atau Bebas.",
      409,
    );
}

/** Isi satu tanggal per jam untuk tampilan Hari; jam di luar slot muncul bila ada bookingnya. */
export async function dayHours(date: string) {
  const { bookings, closures, capacity } = await loadRange(db, date, date);
  const used = new Map<string, number>();
  for (const booking of bookings) {
    const hour = slotHour(booking.time);
    used.set(hour, (used.get(hour) ?? 0) + 1);
  }
  const slots = slotsFor(date);
  const hours = [...new Set([...slots, ...used.keys()])].sort();
  return {
    capacity,
    closure: closures.find((closure) => closure.time === null) ?? null,
    hours: hours.map((time) => ({
      time,
      bookable: slots.includes(time),
      used: used.get(time) ?? 0,
      closure: closures.find((closure) => closure.time === time) ?? null,
    })),
  };
}

/** Kalender kasir satu bulan: ringkasan booking (tanpa yang dibatalkan) dan penutupan. */
export async function appointmentCalendar(actor: Actor, { month }: Month) {
  allow(actor, operations);
  const { start, end } = monthRange(month);
  const range = { gte: dateValue(start), lte: dateValue(end) };
  const [rows, closures, capacity] = await Promise.all([
    db.appointment.findMany({
      where: { visitDate: range, status: { not: "CANCELLED" } },
      select: { id: true, visitDate: true, visitTime: true, customerName: true, status: true },
      orderBy: [{ visitDate: "asc" }, { visitTime: "asc" }, { id: "asc" }],
    }),
    db.appointmentClosure.findMany({
      where: { date: range },
      orderBy: [{ date: "asc" }, { time: { sort: "asc", nulls: "first" } }],
    }),
    slotCapacity(),
  ]);
  const days = new Map<
    string,
    {
      date: string;
      total: number;
      newCount: number;
      appointments: { id: bigint; time: string; customerName: string; status: string }[];
    }
  >();
  for (const row of rows) {
    const date = toDay(row.visitDate);
    const entry = days.get(date) ?? { date, total: 0, newCount: 0, appointments: [] };
    entry.total++;
    if (row.status === "NEW") entry.newCount++;
    entry.appointments.push({
      id: row.id,
      time: row.visitTime,
      customerName: row.customerName,
      status: row.status,
    });
    days.set(date, entry);
  }
  return { month, capacity, days: [...days.values()], closures: closures.map(presentClosure) };
}

/** Kuota per jam dan penutupan mulai hari ini, beserta jumlah booking yang perlu dikabari. */
export async function getAppointmentSettings(actor: Actor) {
  allow(actor, operations);
  const [capacity, closures] = await Promise.all([
    slotCapacity(),
    db.appointmentClosure.findMany({
      where: { date: { gte: dateValue(today()) } },
      orderBy: [{ date: "asc" }, { time: { sort: "asc", nulls: "first" } }],
    }),
  ]);
  const rows = closures.map(presentClosure);
  const open = rows.length
    ? await db.appointment.findMany({
        where: {
          visitDate: { in: closures.map((closure) => closure.date) },
          status: { in: ["NEW", "CONFIRMED"] },
        },
        select: { visitDate: true, visitTime: true },
      })
    : [];
  return {
    slotCapacity: capacity,
    closures: rows.map((closure) => ({
      ...closure,
      booked: open.filter(
        (row) =>
          toDay(row.visitDate) === closure.date &&
          (closure.time === null || slotHour(row.visitTime) === closure.time),
      ).length,
    })),
  };
}

/** Berlaku untuk booking berikutnya; booking yang sudah ada tidak berubah. */
export async function updateAppointmentSettings(
  actor: Actor,
  data: z.infer<typeof appointmentSettingsSchema>,
) {
  allow(actor, operations);
  await db.$transaction(async (tx) => {
    await tx.appointmentSetting.upsert({
      where: { id: 1 },
      create: { id: 1, slotCapacity: data.slotCapacity },
      update: { slotCapacity: data.slotCapacity, updatedAt: wallTime() },
    });
    await tx.posAudit.create({
      data: { adminId: actor.id, action: "APPOINTMENT_CAPACITY", entityId: 1n },
    });
  });
  return getAppointmentSettings(actor);
}

/** Menutup tidak membatalkan booking yang sudah ada; kasir yang mengabari pelanggannya. */
export async function createClosure(actor: Actor, data: z.infer<typeof appointmentClosureSchema>) {
  allow(actor, operations);
  const day = today();
  if (data.date < day || data.date > addDays(day, CLOSURE_MAX_DAYS))
    throw new DomainError("Pilih tanggal antara hari ini dan satu tahun ke depan.", 422);
  if (data.time && !slotsFor(data.date).includes(data.time))
    throw new DomainError("Jam itu memang belum buka di hari tersebut.", 422);
  await db.$transaction(async (tx) => {
    await lockDay(tx, data.date);
    const existing = await tx.appointmentClosure.findMany({
      where: { date: dateValue(data.date) },
      select: { time: true },
    });
    if (existing.some((closure) => closure.time === null))
      throw new DomainError("Tanggal itu sudah ditutup seharian.", 409);
    if (data.time && existing.some((closure) => closure.time === data.time))
      throw new DomainError("Jam itu sudah ditutup.", 409);
    // Tutup seharian menggantikan penutupan per jam di tanggal yang sama.
    if (!data.time)
      await tx.appointmentClosure.deleteMany({ where: { date: dateValue(data.date) } });
    const row = await tx.appointmentClosure.create({
      data: {
        date: dateValue(data.date),
        time: data.time,
        reason: data.reason || null,
        createdAt: wallTime(),
      },
    });
    await tx.posAudit.create({
      data: { adminId: actor.id, action: "APPOINTMENT_CLOSE", entityId: row.id },
    });
  });
  return getAppointmentSettings(actor);
}

export async function deleteClosure(actor: Actor, id: bigint) {
  allow(actor, operations);
  await db.$transaction(async (tx) => {
    await tx.appointmentClosure.delete({ where: { id } });
    await tx.posAudit.create({
      data: { adminId: actor.id, action: "APPOINTMENT_REOPEN", entityId: id },
    });
  });
  return getAppointmentSettings(actor);
}
