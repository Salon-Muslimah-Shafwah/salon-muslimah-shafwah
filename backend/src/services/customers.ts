import { Prisma } from "@prisma/client";
import type { z } from "zod";
import { db } from "../db.js";
import {
  allow,
  dateValue,
  DomainError,
  jakartaParts,
  operations,
  wallTime,
  type Actor,
} from "../lib/rules.js";
import type {
  customerCreateSchema,
  customerSchema,
  customerFiltersSchema,
  historySchema,
} from "../lib/validation.js";
import { assertBirthDateEditable, grantOnFill, isGeneralCustomerName } from "./birthday-voucher.js";

export async function listCustomers(actor: Actor, filters: z.infer<typeof customerFiltersSchema>) {
  allow(actor, operations);
  const { page, limit, q, birthdayMonth, birthdayDay, member } = filters;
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
    ...(member === undefined ? {} : { memberSince: member ? { not: null } : null }),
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
export async function createCustomer(actor: Actor, data: z.infer<typeof customerCreateSchema>) {
  allow(actor, operations);
  const { member, ...profile } = data;
  if (member && isGeneralCustomerName(profile.name))
    throw new DomainError("Pelanggan Umum tidak bisa dijadikan member.", 422);
  return db.$transaction(async (tx) => {
    const now = wallTime();
    const customer = await tx.customer.create({
      data: {
        ...profile,
        birthDate: dateValue(profile.birthDate),
        birthDateChangedAt: profile.birthDate ? now : null,
        memberSince: member ? dateValue(jakartaParts(new Date()).day) : null,
        lastVisitDate: now,
        totalVisitCount: 0,
        visitCount: 0,
      },
    });
    const grantedVoucher = member ? await grantOnFill(tx, customer.id) : null;
    return { ...customer, grantedVoucher };
  });
}
export async function updateCustomer(
  actor: Actor,
  id: bigint,
  data: Partial<z.infer<typeof customerSchema>>,
) {
  allow(actor, operations);
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM customer WHERE id = ${id} FOR UPDATE`;
    const current = await tx.customer.findUniqueOrThrow({ where: { id } });
    const birthDate = dateValue(data.birthDate);
    const changed =
      birthDate !== undefined &&
      (current.birthDate?.getTime() ?? null) !== (birthDate?.getTime() ?? null);
    const now = wallTime();
    // Mengisi dari kosong selalu boleh; mengubah/menghapus terkunci setahun (aturan Owner).
    if (changed && current.birthDate) assertBirthDateEditable(current.birthDateChangedAt, now);
    const customer = await tx.customer.update({
      where: { id },
      data: { ...data, birthDate, ...(changed ? { birthDateChangedAt: now } : {}) },
    });
    const filled = changed && !current.birthDate && !!birthDate;
    const grantedVoucher = filled && customer.memberSince ? await grantOnFill(tx, id) : null;
    return { ...customer, grantedVoucher };
  });
}
/** Tandai pelanggan sebagai member mulai hari ini (WIB). */
export async function startMembership(actor: Actor, id: bigint) {
  allow(actor, operations);
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM customer WHERE id = ${id} FOR UPDATE`;
    const current = await tx.customer.findUniqueOrThrow({ where: { id } });
    if (isGeneralCustomerName(current.name))
      throw new DomainError("Pelanggan Umum tidak bisa dijadikan member.", 422);
    if (current.memberSince) throw new DomainError("Pelanggan ini sudah member.", 409);
    const customer = await tx.customer.update({
      where: { id },
      data: { memberSince: dateValue(jakartaParts(new Date()).day) },
    });
    return { ...customer, grantedVoucher: await grantOnFill(tx, id) };
  });
}
/** Akhiri keanggotaan; voucher yang sudah terbit tidak dicabut. */
export async function endMembership(actor: Actor, id: bigint) {
  allow(actor, operations);
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM customer WHERE id = ${id} FOR UPDATE`;
    const current = await tx.customer.findUniqueOrThrow({ where: { id } });
    if (!current.memberSince) throw new DomainError("Pelanggan ini bukan member.", 409);
    return tx.customer.update({ where: { id }, data: { memberSince: null } });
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
