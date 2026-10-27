import { db } from "../db.js";
import {
  allow,
  DomainError,
  jakartaParts,
  operations,
  overlap,
  withinHours,
  type Actor,
} from "../lib/rules.js";

export async function availability(
  actor: Actor,
  day: string,
  serviceIds: string[],
  staffId?: string,
) {
  allow(actor, [...operations, "CUSTOMER"]);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !serviceIds.length || serviceIds.length > 6)
    throw new DomainError("Pilih tanggal dan layanan.");
  const startDay = new Date(`${day}T00:00:00+07:00`);
  if (
    !Number.isFinite(startDay.getTime()) ||
    jakartaParts(startDay).day !== day ||
    startDay > new Date(Date.now() + 90 * 86400000)
  )
    throw new DomainError("Tanggal tidak valid.");
  const weekday = jakartaParts(startDay).weekday;
  const [hours, holiday, settings, services, staff] = await Promise.all([
    db.businessHours.findUnique({ where: { weekday } }),
    db.businessHoliday.findUnique({ where: { date: day } }),
    db.businessSettings.findUniqueOrThrow({ where: { id: 1 } }),
    db.service.findMany({ where: { id: { in: serviceIds }, active: true } }),
    db.staffProfile.findMany({
      where: {
        ...(staffId ? { id: staffId } : {}),
        user: { active: true, role: { in: ["STAFF", "THERAPIST"] } },
      },
      include: {
        user: { select: { name: true } },
        services: true,
        workingHours: { where: { weekday } },
        timeOff: {
          where: {
            startsAt: { lt: new Date(startDay.getTime() + 86400000) },
            endsAt: { gt: startDay },
          },
        },
        reservations: {
          where: {
            startsAt: { lt: new Date(startDay.getTime() + 86400000) },
            blockedUntil: { gt: startDay },
            status: { in: ["PENDING", "CONFIRMED", "IN_PROGRESS", "COMPLETED"] },
          },
        },
      },
      orderBy: { id: "asc" },
    }),
  ]);
  if (services.length !== serviceIds.length) throw new DomainError("Layanan tidak tersedia.");
  if (!hours || hours.closed || holiday) return [];
  const duration = services.reduce((n, s) => n + s.duration, 0);
  const slots: { startsAt: string; time: string; staffId: string; staffName: string }[] = [];
  for (
    let minute = Math.ceil(hours.opens / 15) * 15;
    minute + duration <= hours.closes;
    minute += 15
  ) {
    const startsAt = new Date(startDay.getTime() + minute * 60000);
    if (startsAt <= new Date(Date.now() + 60000)) continue;
    const endsAt = new Date(startsAt.getTime() + duration * 60000);
    const blocked = new Date(endsAt.getTime() + settings.bufferMinutes * 60000);
    for (const person of staff) {
      if (!serviceIds.every((id) => person.services.some((s) => s.serviceId === id))) continue;
      try {
        withinHours(startsAt, endsAt, person.workingHours[0] ?? null);
      } catch {
        continue;
      }
      if (
        person.timeOff.some((t) => overlap(startsAt, blocked, t.startsAt, t.endsAt)) ||
        person.reservations.some((r) => overlap(startsAt, blocked, r.startsAt, r.blockedUntil))
      )
        continue;
      slots.push({
        startsAt: startsAt.toISOString(),
        time: `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`,
        staffId: person.id,
        staffName: person.user.name,
      });
    }
  }
  return slots;
}
