import type { z } from "zod";
import { db } from "../db.js";
import { DomainError, type Actor } from "../lib/rules.js";
import { profileSchema, registerSchema } from "../lib/validation.js";
import { hashPassword } from "../lib/password.js";
import { rateLimit } from "../rate-limit.js";
import { birthDateValue, customerDto } from "../lib/customer-dates.js";
import { customerLock } from "./customers.js";

export async function registerAccount(data: z.infer<typeof registerSchema>) {
  await rateLimit("registration", 30);
  const passwordHash = await hashPassword(data.password);
  await db.$transaction(async (tx) => {
    const tier = await tx.membershipTier.findUniqueOrThrow({ where: { name: "REGULAR" } });
    await tx.user.create({
      data: {
        name: data.name,
        email: data.email,
        passwordHash,
        customer: {
          create: {
            name: data.name,
            email: data.email,
            phone: data.phone,
            dateOfBirth: birthDateValue(data.dateOfBirth),
            membership: { create: { tierId: tier.id } },
          },
        },
      },
    });
  });
  return { message: "Akun berhasil dibuat. Silakan masuk." };
}

export async function getAccount(actor: Actor) {
  const account = await db.user.findUniqueOrThrow({
    where: { id: actor.id },
    select: { id: true, name: true, email: true, role: true },
  });
  const customer = actor.customerId
    ? await db.customerProfile.findUnique({
        where: { id: actor.customerId },
        select: {
          id: true,
          name: true,
          phone: true,
          dateOfBirth: true,
          membership: { include: { tier: true } },
          points: { orderBy: { createdAt: "desc" }, take: 100 },
        },
      })
    : null;
  const balance = actor.customerId
    ? ((
        await db.loyaltyPointTransaction.aggregate({
          where: { customerId: actor.customerId },
          _sum: { amount: true },
        })
      )._sum.amount ?? 0)
    : 0;
  return { ...account, customer: customer ? customerDto(customer) : null, balance };
}

export async function updateProfile(actor: Actor, data: z.infer<typeof profileSchema>) {
  if (!actor.customerId) throw new DomainError("Profil pelanggan tidak ditemukan.", 404);
  const customerId = actor.customerId;
  return db.$transaction(async (tx) => {
    const customer = await customerLock(tx, customerId);
    if (!customer.active) throw new DomainError("Profil pelanggan tidak aktif.", 409);
    await tx.user.update({ where: { id: actor.id }, data: { name: data.name } });
    return tx.customerProfile.update({
      where: { id: customerId },
      data: { ...data, dateOfBirth: birthDateValue(data.dateOfBirth) },
      select: { id: true },
    });
  });
}
