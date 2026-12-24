import type { z } from "zod";
import { db } from "../db.js";
import { allow, DomainError, type Actor } from "../lib/rules.js";
import { demoData } from "../lib/environment.js";
import { hashPassword, verifyPassword } from "../lib/password.js";
import type { accountUpdateSchema } from "../lib/validation.js";
import { adminSelect } from "../auth.js";
import { rateLimit } from "../rate-limit.js";

export async function getAccount(actor: Actor) {
  allow(actor, ["OWNER"]);
  const admin = await db.admin.findUniqueOrThrow({ where: { id: actor.id }, select: adminSelect });
  return { ...admin, demoData: demoData() };
}
export async function updateProfile(
  actor: Actor,
  { currentPassword, ...data }: z.infer<typeof accountUpdateSchema>,
) {
  allow(actor, ["OWNER"]);
  if (data.password || data.username) {
    await rateLimit(`account:${actor.id}`, 10);
    const { password } = await db.admin.findUniqueOrThrow({
      where: { id: actor.id },
      select: { password: true },
    });
    // 422, bukan 401: sesi masih sah, jadi frontend tidak boleh mengeluarkan pengguna.
    if (!(await verifyPassword(currentPassword ?? "", password)))
      throw new DomainError("Kata sandi sekarang tidak sesuai.", 422);
  }
  if (data.username) {
    const taken = await db.admin.findFirst({
      where: {
        username: { equals: data.username, mode: "insensitive" },
        NOT: { id: actor.id },
      },
      select: { id: true },
    });
    if (taken) throw new DomainError("Username sudah dipakai akun lain.", 409);
  }
  const password = data.password ? await hashPassword(data.password) : undefined;
  return db.$transaction(async (tx) => {
    const admin = await tx.admin.update({
      where: { id: actor.id },
      data: { ...data, password },
      select: adminSelect,
    });
    if (password) await tx.posSession.deleteMany({ where: { adminId: actor.id } });
    return { ...admin, demoData: demoData() };
  });
}
