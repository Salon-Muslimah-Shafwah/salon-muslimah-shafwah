import type { z } from "zod";
import { db } from "../db.js";
import { allow, DomainError, jakartaParts, withinHours, type Actor } from "../lib/rules.js";
import { staffCreateSchema, staffUpdateSchema } from "../lib/validation.js";
import { hashPassword } from "../lib/password.js";

export function listStaff(actor: Actor) {
  allow(actor, ["OWNER"]);
  return db.staffProfile.findMany({
    include: {
      user: { select: { id: true, name: true, email: true, role: true, active: true } },
      workingHours: true,
      services: true,
      timeOff: true,
    },
  });
}

export async function createStaff(actor: Actor, data: z.infer<typeof staffCreateSchema>) {
  allow(actor, ["OWNER"]);
  const passwordHash = await hashPassword(data.password);
  return db.$transaction(async (tx) => {
    const account = await tx.user.create({
      data: {
        name: data.name,
        email: data.email,
        passwordHash,
        role: data.role,
        staff: { create: {} },
      },
      select: { id: true },
    });
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "STAFF_CREATED",
        entityId: account.id,
        detail: { role: data.role },
      },
    });
    return account;
  });
}

export async function updateStaff(
  actor: Actor,
  id: string,
  data: z.infer<typeof staffUpdateSchema>,
) {
  allow(actor, ["OWNER"]);
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "StaffProfile" WHERE id = ${id} FOR UPDATE`;
    const staff = await tx.staffProfile.findUniqueOrThrow({ where: { id } });
    const upcoming = await tx.reservation.findMany({
      where: {
        staffId: id,
        startsAt: { gte: new Date() },
        status: { in: ["PENDING", "CONFIRMED", "IN_PROGRESS"] },
      },
      include: { services: true },
    });
    for (const booking of upcoming) {
      if (
        !data.active ||
        !booking.services.every((service) => data.serviceIds.includes(service.serviceId))
      )
        throw new DomainError(
          "Selesaikan perubahan reservasi terapis sebelum menonaktifkan akun atau layanan.",
          409,
        );
      withinHours(
        booking.startsAt,
        booking.endsAt,
        data.hours.find((hour) => hour.weekday === jakartaParts(booking.startsAt).weekday) ?? null,
      );
    }
    await tx.user.update({ where: { id: staff.userId }, data: { active: data.active } });
    await tx.staffService.deleteMany({ where: { staffId: id } });
    await tx.staffService.createMany({
      data: data.serviceIds.map((serviceId) => ({ staffId: id, serviceId })),
    });
    await tx.staffWorkingHours.deleteMany({ where: { staffId: id } });
    await tx.staffWorkingHours.createMany({ data: data.hours.map((h) => ({ ...h, staffId: id })) });
    await tx.auditLog.create({
      data: { actorId: actor.id, action: "STAFF_UPDATED", entityId: id, detail: data },
    });
    return { message: "Staf disimpan." };
  });
}
