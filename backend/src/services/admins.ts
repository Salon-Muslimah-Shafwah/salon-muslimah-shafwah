import type { z } from "zod";
import { db } from "../db.js";
import { DomainError, requireOwnerAccount, type Actor } from "../lib/rules.js";
import { hashPassword } from "../lib/password.js";
import type { adminCreateSchema, adminUpdateSchema } from "../lib/validation.js";
import { rateLimit } from "../rate-limit.js";

/** Kolom akun yang boleh dikirim ke frontend (tanpa hash kata sandi). */
const managedSelect = {
  id: true,
  name: true,
  username: true,
  phoneNumber: true,
  isOwner: true,
  active: true,
} as const;

async function assertUsernameFree(username: string, except?: bigint) {
  const taken = await db.admin.findFirst({
    where: {
      username: { equals: username, mode: "insensitive" },
      NOT: except ? { id: except } : {},
    },
    select: { id: true },
  });
  if (taken) throw new DomainError("Username sudah dipakai.", 409);
}

export async function listAdmins(actor: Actor) {
  requireOwnerAccount(actor);
  return db.admin.findMany({
    select: managedSelect,
    orderBy: [{ isOwner: "desc" }, { active: "desc" }, { id: "asc" }],
  });
}

export async function createAdmin(actor: Actor, data: z.infer<typeof adminCreateSchema>) {
  requireOwnerAccount(actor);
  await rateLimit(`admins:${actor.id}`, 30);
  await assertUsernameFree(data.username);
  const password = await hashPassword(data.password);
  return db.$transaction(async (tx) => {
    const admin = await tx.admin.create({
      data: { ...data, password, isOwner: false, active: true },
      select: managedSelect,
    });
    await tx.posAudit.create({
      data: { adminId: actor.id, action: "ADMIN_CREATED", entityId: admin.id },
    });
    return admin;
  });
}

export async function updateAdmin(
  actor: Actor,
  id: bigint,
  { active, ...data }: z.infer<typeof adminUpdateSchema>,
) {
  requireOwnerAccount(actor);
  await rateLimit(`admins:${actor.id}`, 30);
  const target = await db.admin.findUnique({ where: { id }, select: { id: true } });
  if (!target) throw new DomainError("Akun tidak ditemukan.", 404);
  if (active === false && id === actor.id)
    throw new DomainError("Akun Owner yang sedang dipakai tidak dapat dinonaktifkan.", 422);
  if (data.username) await assertUsernameFree(data.username, id);
  const password = data.password ? await hashPassword(data.password) : undefined;
  return db.$transaction(async (tx) => {
    const admin = await tx.admin.update({
      where: { id },
      data: { ...data, password, active },
      select: managedSelect,
    });
    // Kata sandi direset atau akun dinonaktifkan: semua sesi akun itu langsung putus.
    if (password || active === false) await tx.posSession.deleteMany({ where: { adminId: id } });
    await tx.posAudit.create({
      data: { adminId: actor.id, action: "ADMIN_UPDATED", entityId: id },
    });
    return admin;
  });
}
