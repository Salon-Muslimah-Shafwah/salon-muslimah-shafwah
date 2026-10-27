import { db } from "../db.js";
import { allow, DomainError, operations, type Actor } from "../lib/rules.js";
import { Prisma } from "@prisma/client";
import { customerSchema, customerFiltersSchema } from "../lib/validation.js";
import { birthDateValue, customerDto } from "../lib/customer-dates.js";
import type { z } from "zod";
export async function customerLock(tx: Prisma.TransactionClient, id: string) {
  const rows = await tx.$queryRaw<
    { id: string; active: boolean }[]
  >`SELECT id, active FROM "CustomerProfile" WHERE id = ${id} FOR UPDATE`;
  if (!rows.length) throw new DomainError("Pelanggan tidak ditemukan.", 404);
  return rows[0];
}

export async function listCustomers(actor: Actor, filters: z.infer<typeof customerFiltersSchema>) {
  allow(actor, operations);
  const birthdayIds =
    filters.birthdayMonth === undefined
      ? undefined
      : await db.$queryRaw<{ id: string }[]>`
    SELECT id FROM "CustomerProfile"
    WHERE EXTRACT(MONTH FROM "dateOfBirth") = ${filters.birthdayMonth}
      AND (${filters.birthdayDay ?? null}::int IS NULL OR EXTRACT(DAY FROM "dateOfBirth") = ${filters.birthdayDay ?? null}::int)`;
  const where: Prisma.CustomerProfileWhereInput = {
    active: filters.active,
    OR: [
      { name: { contains: filters.q, mode: "insensitive" } },
      { phone: { contains: filters.q } },
    ],
    ...(birthdayIds ? { id: { in: birthdayIds.map((row) => row.id) } } : {}),
    ...(filters.tierId ? { membership: { tierId: filters.tierId } } : {}),
  };
  const [customers, total] = await db.$transaction(
    [
      db.customerProfile.findMany({
        where,
        include: {
          membership: { include: { tier: true } },
          _count: { select: { reservations: true } },
        },
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
        skip: (filters.page - 1) * filters.limit,
        take: filters.limit,
      }),
      db.customerProfile.count({ where }),
    ],
    { isolationLevel: "RepeatableRead" },
  );
  return { data: customers.map(customerDto), total, page: filters.page, limit: filters.limit };
}

export async function getCustomer(actor: Actor, id: string) {
  allow(actor, operations);
  const customer = await db.customerProfile.findUnique({
    where: { id },
    include: {
      membership: { include: { tier: true } },
      _count: { select: { reservations: true, sales: true } },
    },
  });
  if (!customer) throw new DomainError("Pelanggan tidak ditemukan.", 404);
  const balance =
    (
      await db.loyaltyPointTransaction.aggregate({
        where: { customerId: id },
        _sum: { amount: true },
      })
    )._sum.amount ?? 0;
  return { ...customerDto(customer), balance };
}

export async function createCustomer(actor: Actor, data: z.infer<typeof customerSchema>) {
  allow(actor, operations);
  return db.$transaction(async (tx) => {
    const tier = await tx.membershipTier.findUniqueOrThrow({ where: { name: "REGULAR" } });
    const customer = await tx.customerProfile.create({
      data: {
        ...data,
        dateOfBirth: birthDateValue(data.dateOfBirth),
        email: data.email || null,
        membership: { create: { tierId: tier.id } },
      },
    });
    await tx.auditLog.create({
      data: { actorId: actor.id, action: "CUSTOMER_CREATED", entityId: customer.id, detail: {} },
    });
    return customerDto(customer);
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
      data: { ...data, dateOfBirth: birthDateValue(data.dateOfBirth), email: data.email || null },
    });
    await tx.auditLog.create({
      data: { actorId: actor.id, action: "CUSTOMER_UPDATED", entityId: id, detail: {} },
    });
    return customerDto(customer);
  });
}

export async function changeCustomerStatus(actor: Actor, id: string, active: boolean) {
  allow(actor, ["OWNER"]);
  return db.$transaction(async (tx) => {
    await customerLock(tx, id);
    if (
      !active &&
      (await tx.reservation.count({
        where: {
          customerId: id,
          OR: [
            { status: { in: ["PENDING", "CONFIRMED", "IN_PROGRESS"] } },
            { status: "COMPLETED", sale: null },
          ],
        },
      }))
    )
      throw new DomainError(
        "Selesaikan atau batalkan reservasi dan lunasi perawatan sebelum mengarsipkan pelanggan.",
        409,
      );
    const customer = await tx.customerProfile.update({ where: { id }, data: { active } });
    if (customer.userId) {
      const user = await tx.user.findUniqueOrThrow({ where: { id: customer.userId } });
      if (user.role !== "CUSTOMER")
        throw new DomainError("Profil terhubung ke akun selain pelanggan.", 409);
      await tx.user.update({ where: { id: customer.userId }, data: { active } });
      if (!active) await tx.authSession.deleteMany({ where: { userId: customer.userId } });
    }
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: active ? "CUSTOMER_RESTORED" : "CUSTOMER_ARCHIVED",
        entityId: id,
        detail: { active },
      },
    });
    return customerDto(customer);
  });
}

export async function updateMembership(
  actor: Actor,
  id: string,
  data: { tierId: string; expiresAt: string | null },
) {
  allow(actor, ["OWNER"]);
  return db.$transaction(async (tx) => {
    const customer = await customerLock(tx, id);
    if (!customer.active)
      throw new DomainError("Aktifkan kembali pelanggan sebelum mengubah membership.", 409);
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
