import { db } from "../db.js";
import { allow, DomainError, operations, type Actor } from "../lib/rules.js";
import type { Prisma } from "@prisma/client";
import { customerSchema } from "../lib/validation.js";
import type { z } from "zod";
export async function customerLock(tx: Prisma.TransactionClient, id: string) {
  const rows = await tx.$queryRaw<
    { id: string }[]
  >`SELECT id FROM "CustomerProfile" WHERE id = ${id} FOR UPDATE`;
  if (!rows.length) throw new DomainError("Pelanggan tidak ditemukan.", 404);
}

export function listCustomers(actor: Actor, search: string) {
  allow(actor, operations);
  return db.customerProfile.findMany({
    where: {
      OR: [{ name: { contains: search, mode: "insensitive" } }, { phone: { contains: search } }],
    },
    include: {
      membership: { include: { tier: true } },
      _count: { select: { reservations: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
}

export async function createCustomer(actor: Actor, data: z.infer<typeof customerSchema>) {
  allow(actor, operations);
  return db.$transaction(async (tx) => {
    const tier = await tx.membershipTier.findUniqueOrThrow({ where: { name: "REGULAR" } });
    const customer = await tx.customerProfile.create({
      data: { ...data, email: data.email || null, membership: { create: { tierId: tier.id } } },
    });
    await tx.auditLog.create({
      data: { actorId: actor.id, action: "CUSTOMER_CREATED", entityId: customer.id, detail: {} },
    });
    return customer;
  });
}

export async function updateCustomer(
  actor: Actor,
  id: string,
  data: z.infer<typeof customerSchema>,
) {
  allow(actor, operations);
  return db.$transaction(async (tx) => {
    await customerLock(tx, id);
    const customer = await tx.customerProfile.update({
      where: { id },
      data: { ...data, email: data.email || null },
    });
    await tx.auditLog.create({
      data: { actorId: actor.id, action: "CUSTOMER_UPDATED", entityId: id, detail: {} },
    });
    return customer;
  });
}

export async function updateMembership(
  actor: Actor,
  id: string,
  data: { tierId: string; expiresAt: string | null },
) {
  allow(actor, ["OWNER"]);
  return db.$transaction(async (tx) => {
    await customerLock(tx, id);
    const membership = await tx.customerMembership.upsert({
      where: { customerId: id },
      create: { customerId: id, ...data },
      update: data,
    });
    await tx.auditLog.create({
      data: { actorId: actor.id, action: "MEMBERSHIP_UPDATED", entityId: id, detail: data },
    });
    return membership;
  });
}
