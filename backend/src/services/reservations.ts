import { Prisma, ReservationStatus } from "@prisma/client";
import { db } from "../db.js";
import {
  allow,
  canCancel,
  DomainError,
  jakartaParts,
  operations,
  owns,
  therapists,
  transition,
  withinHours,
  type Actor,
} from "../lib/rules.js";
import { bookingSchema } from "../lib/validation.js";
import type { z } from "zod";
import { customerLock } from "./customers.js";
import { rateLimit } from "../rate-limit.js";
type Tx = Prisma.TransactionClient;
const activeStatuses: ReservationStatus[] = ["PENDING", "CONFIRMED", "IN_PROGRESS", "COMPLETED"];

export function listReservations(actor: Actor, day?: string) {
  allow(actor, [...operations, ...therapists, "CUSTOMER"]);
  const where: Prisma.ReservationWhereInput =
    actor.role === "CUSTOMER"
      ? { customerId: actor.customerId ?? "none" }
      : therapists.includes(actor.role)
        ? { staffId: actor.staffId ?? "none" }
        : {};
  if (day) {
    const start = new Date(`${day}T00:00:00+07:00`);
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
      !Number.isFinite(start.getTime()) ||
      jakartaParts(start).day !== day
    )
      throw new DomainError("Tanggal tidak valid.");
    where.startsAt = { gte: start, lt: new Date(start.getTime() + 86400000) };
  }
  return db.reservation.findMany({
    where,
    include: {
      customer: { select: { name: true } },
      staff: { select: { user: { select: { name: true } } } },
      services: true,
      sale: { select: { id: true, invoice: true } },
    },
    orderBy: { startsAt: "desc" },
    take: 100,
  });
}

async function schedule(
  tx: Tx,
  staffId: string,
  serviceIds: string[],
  startsAt: Date,
  duration: number,
  excludeId?: string,
) {
  const settings = await tx.businessSettings.findUniqueOrThrow({ where: { id: 1 } });
  const endsAt = new Date(startsAt.getTime() + duration * 60000);
  const blockedUntil = new Date(endsAt.getTime() + settings.bufferMinutes * 60000);
  const { day, weekday } = jakartaParts(startsAt);
  withinHours(startsAt, endsAt, await tx.businessHours.findUnique({ where: { weekday } }));
  if (await tx.businessHoliday.findUnique({ where: { date: day } }))
    throw new DomainError("Salon tutup pada tanggal tersebut.");
  await tx.$queryRaw`SELECT id FROM "StaffProfile" WHERE id = ${staffId} FOR UPDATE`;
  const staff = await tx.staffProfile.findUnique({
    where: { id: staffId },
    include: { user: true, services: true },
  });
  if (
    !staff?.user.active ||
    !therapists.includes(staff.user.role) ||
    !serviceIds.every((id) => staff.services.some((s) => s.serviceId === id))
  )
    throw new DomainError("Terapis tidak tersedia untuk layanan ini.");
  withinHours(
    startsAt,
    endsAt,
    await tx.staffWorkingHours.findUnique({ where: { staffId_weekday: { staffId, weekday } } }),
  );
  if (
    await tx.staffTimeOff.count({
      where: { staffId, startsAt: { lt: blockedUntil }, endsAt: { gt: startsAt } },
    })
  )
    throw new DomainError("Terapis sedang tidak bertugas.");
  if (
    await tx.reservation.count({
      where: {
        id: { not: excludeId },
        staffId,
        status: { in: activeStatuses },
        startsAt: { lt: blockedUntil },
        blockedUntil: { gt: startsAt },
      },
    })
  )
    throw new DomainError("Waktu terapis sudah terisi. Pilih waktu lain.", 409);
  return { endsAt, blockedUntil };
}

export async function createReservation(actor: Actor, data: z.infer<typeof bookingSchema>) {
  allow(actor, [...operations, "CUSTOMER"]);
  await rateLimit(`booking:${actor.id}`, 30);
  const customerId = actor.role === "CUSTOMER" ? actor.customerId : data.customerId;
  if (!customerId) throw new DomainError("Pilih pelanggan.");
  owns(actor, customerId);
  const startsAt = new Date(data.startsAt);
  if (
    startsAt < new Date(Date.now() + 60000) ||
    startsAt > new Date(Date.now() + 90 * 86400000) ||
    startsAt.getUTCSeconds() ||
    startsAt.getUTCMilliseconds() ||
    jakartaParts(startsAt).minute % 15
  )
    throw new DomainError("Pilih jadwal kelipatan 15 menit, dalam 90 hari ke depan.");
  return db.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtextextended(${"booking:" + data.requestKey}, 0))`;
      const customer = await customerLock(tx, customerId);
      const existing = await tx.reservation.findUnique({ where: { requestKey: data.requestKey } });
      if (existing) {
        owns(actor, existing.customerId);
        if (existing.customerId !== customerId)
          throw new DomainError("Kunci permintaan sudah digunakan.", 409);
        return existing;
      }
      if (!customer.active) throw new DomainError("Pelanggan sudah diarsipkan.", 409);
      const services = await tx.service.findMany({
        where: { id: { in: data.serviceIds }, active: true },
      });
      if (services.length !== data.serviceIds.length)
        throw new DomainError("Layanan tidak tersedia.");
      const ordered = data.serviceIds.map((id) => {
        const service = services.find((service) => service.id === id);
        if (!service) throw new DomainError("Layanan tidak tersedia.");
        return service;
      });
      const duration = ordered.reduce((sum, item) => sum + item.duration, 0);
      const staff = await tx.staffProfile.findMany({
        where: {
          ...(data.staffId ? { id: data.staffId } : {}),
          user: { active: true, role: { in: ["STAFF", "THERAPIST"] } },
        },
        orderBy: { id: "asc" },
      });
      let lastError: unknown = new DomainError("Belum ada terapis yang tersedia.", 409);
      for (const candidate of staff) {
        let interval;
        try {
          interval = await schedule(tx, candidate.id, data.serviceIds, startsAt, duration);
        } catch (error) {
          if (!(error instanceof DomainError)) throw error;
          lastError = error;
          continue;
        }
        const booking = await tx.reservation.create({
          data: {
            requestKey: data.requestKey,
            customerId,
            staffId: candidate.id,
            startsAt,
            ...interval,
            services: {
              create: ordered.map((item, position) => ({
                serviceId: item.id,
                name: item.name,
                unitPrice: item.price,
                duration: item.duration,
                position,
              })),
            },
          },
        });
        await tx.auditLog.create({
          data: {
            actorId: actor.id,
            action: "RESERVATION_CREATED",
            entityId: booking.id,
            detail: { staffId: candidate.id },
          },
        });
        return booking;
      }
      throw lastError;
    },
    { timeout: 15000 },
  );
}

export async function updateReservation(
  actor: Actor,
  id: string,
  status?: ReservationStatus,
  startsAt?: Date,
) {
  return db.$transaction(async (tx) => {
    const initial = await tx.reservation.findUnique({ where: { id } });
    if (!initial) throw new DomainError("Reservasi tidak ditemukan.", 404);
    if (actor.role === "CUSTOMER") owns(actor, initial.customerId);
    else if (therapists.includes(actor.role)) {
      if (
        initial.staffId !== actor.staffId ||
        startsAt ||
        !["IN_PROGRESS", "COMPLETED"].includes(status ?? "")
      )
        throw new DomainError("Akses jadwal ditolak.", 403);
    } else allow(actor, operations);
    await customerLock(tx, initial.customerId);
    await tx.$queryRaw`SELECT id FROM "Reservation" WHERE id = ${id} FOR UPDATE`;
    const booking = await tx.reservation.findUniqueOrThrow({
      where: { id },
      include: { services: true },
    });
    if (actor.role === "CUSTOMER") {
      if (status !== "CANCELLED" && !startsAt)
        throw new DomainError("Perubahan tidak diizinkan.", 403);
      const settings = await tx.businessSettings.findUniqueOrThrow({ where: { id: 1 } });
      canCancel(booking.startsAt, settings.cancellationHours);
    }
    let interval = {};
    if (startsAt) {
      if (!["CONFIRMED", "PENDING"].includes(booking.status))
        throw new DomainError("Reservasi ini tidak dapat dijadwalkan ulang.");
      if (
        startsAt <= new Date() ||
        startsAt > new Date(Date.now() + 90 * 86400000) ||
        jakartaParts(startsAt).minute % 15 ||
        startsAt.getUTCSeconds() ||
        startsAt.getUTCMilliseconds()
      )
        throw new DomainError("Jadwal baru tidak valid.");
      interval = await schedule(
        tx,
        booking.staffId,
        booking.services.map((s) => s.serviceId),
        startsAt,
        booking.services.reduce((n, s) => n + s.duration, 0),
        id,
      );
    }
    if (status) {
      transition(booking.status, status);
      if (["IN_PROGRESS", "COMPLETED", "NO_SHOW"].includes(status) && booking.startsAt > new Date())
        throw new DomainError("Jadwal perawatan belum dimulai.");
    }
    const result = await tx.reservation.update({
      where: { id },
      data: { ...(status ? { status } : {}), ...(startsAt ? { startsAt, ...interval } : {}) },
    });
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: startsAt ? "RESERVATION_RESCHEDULED" : "RESERVATION_STATUS",
        entityId: id,
        detail: {
          from: booking.status,
          to: status ?? booking.status,
          startsAt: result.startsAt.toISOString(),
        },
      },
    });
    return result;
  });
}
