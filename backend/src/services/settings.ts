import type { z } from "zod";
import { db } from "../db.js";
import { allow, type Actor } from "../lib/rules.js";
import { settingsSchema } from "../lib/validation.js";

export async function getSettings(actor: Actor) {
  allow(actor, ["OWNER"]);
  const [settings, hours, holidays] = await Promise.all([
    db.businessSettings.findUniqueOrThrow({ where: { id: 1 } }),
    db.businessHours.findMany({ orderBy: { weekday: "asc" } }),
    db.businessHoliday.findMany(),
  ]);
  return { settings, hours, holidays };
}

export async function saveSettings(actor: Actor, data: z.infer<typeof settingsSchema>) {
  allow(actor, ["OWNER"]);
  return db.$transaction(async (tx) => {
    const settings = await tx.businessSettings.update({ where: { id: 1 }, data });
    await tx.auditLog.create({
      data: { actorId: actor.id, action: "SETTINGS_UPDATED", entityId: "1", detail: data },
    });
    return settings;
  });
}

export async function saveHours(
  actor: Actor,
  hours: { weekday: number; opens: number; closes: number; closed: boolean }[],
) {
  allow(actor, ["OWNER"]);
  return db.$transaction(async (tx) => {
    for (const hour of hours)
      await tx.businessHours.upsert({
        where: { weekday: hour.weekday },
        create: hour,
        update: hour,
      });
    await tx.auditLog.create({
      data: { actorId: actor.id, action: "HOURS_UPDATED", entityId: "1", detail: hours },
    });
    return { message: "Jam buka disimpan." };
  });
}

export async function saveTier(actor: Actor, id: string, discountBps: number) {
  allow(actor, ["OWNER"]);
  return db.$transaction(async (tx) => {
    const tier = await tx.membershipTier.update({ where: { id }, data: { discountBps } });
    await tx.auditLog.create({
      data: { actorId: actor.id, action: "TIER_UPDATED", entityId: id, detail: { discountBps } },
    });
    return tier;
  });
}
