import { Prisma } from "@prisma/client";
import type { z } from "zod";
import { db } from "../db.js";
import { allow, dateValue, operations, wallTime, type Actor } from "../lib/rules.js";
import type { customerSchema, customerFiltersSchema, historySchema } from "../lib/validation.js";

export async function listCustomers(actor: Actor, filters: z.infer<typeof customerFiltersSchema>) {
  allow(actor, operations);
  const { page, limit, q, birthdayMonth, birthdayDay } = filters;
  const birthdayIds = birthdayMonth
    ? await db.$queryRaw<
        { id: bigint }[]
      >`SELECT id FROM customer WHERE EXTRACT(MONTH FROM birth_date) = ${birthdayMonth} AND (${birthdayDay ?? null}::integer IS NULL OR EXTRACT(DAY FROM birth_date) = ${birthdayDay ?? null})`
    : null;
  const where: Prisma.CustomerWhereInput = {
    ...(q
      ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { phoneNumber: { contains: q } }] }
      : {}),
    ...(birthdayIds ? { id: { in: birthdayIds.map((v) => v.id) } } : {}),
  };
  const [data, total] = await db.$transaction([
    db.customer.findMany({ where, orderBy: { id: "desc" }, skip: (page - 1) * limit, take: limit }),
    db.customer.count({ where }),
  ]);
  return { data, total, page, limit };
}
export async function getCustomer(actor: Actor, id: bigint) {
  allow(actor, operations);
  return db.customer.findUniqueOrThrow({
    where: { id },
    include: { _count: { select: { transactions: true, vouchers: true } } },
  });
}
export async function createCustomer(actor: Actor, data: z.infer<typeof customerSchema>) {
  allow(actor, operations);
  return db.customer.create({
    data: {
      ...data,
      birthDate: dateValue(data.birthDate),
      lastVisitDate: wallTime(),
      totalVisitCount: 0,
      visitCount: 0,
    },
  });
}
export async function updateCustomer(
  actor: Actor,
  id: bigint,
  data: Partial<z.infer<typeof customerSchema>>,
) {
  allow(actor, operations);
  return db.customer.update({
    where: { id },
    data: { ...data, birthDate: dateValue(data.birthDate) },
  });
}
export async function treatmentHistory(
  actor: Actor,
  customerId: bigint,
  filters: z.infer<typeof historySchema>,
) {
  allow(actor, operations);
  const { page, limit, from, to } = filters;
  const customer = await db.customer.findUniqueOrThrow({
    where: { id: customerId },
    select: { id: true, name: true },
  });
  const where = {
    transaction: {
      customerId,
      date: {
        ...(from ? { gte: dateValue(from)! } : {}),
        ...(to ? { lt: new Date(dateValue(to)!.getTime() + 86400000) } : {}),
      },
    },
  };
  const [data, total] = await db.$transaction([
    db.customerTransactionItem.findMany({
      where,
      include: { treatment: true, package: true, staff: true, transaction: true },
      orderBy: [{ transaction: { date: "desc" } }, { id: "desc" }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    db.customerTransactionItem.count({ where }),
  ]);
  return { customer, data, total, page, limit };
}
