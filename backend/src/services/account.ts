import type { z } from "zod";
import { db } from "../db.js";
import { allow, type Actor } from "../lib/rules.js";
import { hashPassword } from "../lib/password.js";
import type { adminSchema } from "../lib/validation.js";
import { adminSelect } from "../auth.js";

export async function getAccount(actor: Actor) {
  allow(actor, ["OWNER"]);
  return db.admin.findUniqueOrThrow({ where: { id: actor.id }, select: adminSelect });
}
export async function updateProfile(actor: Actor, data: Partial<z.infer<typeof adminSchema>>) {
  allow(actor, ["OWNER"]);
  const password = data.password ? await hashPassword(data.password) : undefined;
  return db.$transaction(async (tx) => {
    const admin = await tx.admin.update({
      where: { id: actor.id },
      data: { ...data, password },
      select: adminSelect,
    });
    if (password) await tx.posSession.deleteMany({ where: { adminId: actor.id } });
    return admin;
  });
}
