import { Prisma } from "@prisma/client";
import type { z } from "zod";
import { db } from "../db.js";
import {
  addDays,
  allow,
  dateValue,
  DomainError,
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
import {
  hasMemberBenefits,
  renewal,
  REMINDER_DAYS,
  startPeriod,
  type MembershipPeriod,
} from "../lib/membership-rules.js";
import type { membershipRenewSchema } from "../lib/validation.js";
import { assertBirthDateEditable, grantOnFill, isGeneralCustomerName } from "./birthday-voucher.js";
import {
  customerMembership,
  membershipDates,
  membershipPeriodMonths,
  todayWib,
} from "./membership.js";

type Tx = Prisma.TransactionClient;
const periodData = (period: MembershipPeriod) => ({
  memberSince: dateValue(period.memberSince),
  memberUntil: dateValue(period.memberUntil),
});
const audit = (tx: Tx, actor: Actor, action: string, customerId: bigint) =>
  tx.posAudit.create({ data: { adminId: actor.id, action, entityId: customerId } });

/** Filter status keanggotaan pada hari ini (WIB). `active` = masih punya benefit. */
function membershipWhere(
  membership: "active" | "expiring" | "expired" | "none" | undefined,
): Prisma.CustomerWhereInput {
  const today = dateValue(todayWib());
  const reminderStart = dateValue(addDays(todayWib(), REMINDER_DAYS));
  switch (membership) {
    case "active":
      return { memberUntil: { gte: today } };
    case "expiring":
      return { memberUntil: { gte: today, lt: reminderStart } };
    case "expired":
      return { memberUntil: { lt: today } };
    case "none":
      return { memberSince: null };
    default:
      return {};
  }
}

export async function listCustomers(actor: Actor, filters: z.infer<typeof customerFiltersSchema>) {
  allow(actor, operations);
  const { page, limit, birthdayMonth, birthdayDay, member, membership } = filters;
  // Prisma meneruskan % dan _ sebagai wildcard LIKE; di kotak pencarian keduanya huruf biasa.
  const q = filters.q?.replace(/[\\%_]/g, "\\$&");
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
    ...(member === undefined
      ? {}
      : member
        ? membershipWhere("active")
        : { OR: [membershipWhere("none"), membershipWhere("expired")] }),
    ...membershipWhere(membership),
  };
  const [data, total] = await db.$transaction([
    db.customer.findMany({
      where,
      // Segera berakhir: yang paling dekat habis di atas; berakhir: yang baru habis di atas.
      orderBy:
        membership === "expiring"
          ? [{ memberUntil: "asc" }, { id: "desc" }]
          : membership === "expired"
            ? [{ memberUntil: "desc" }, { id: "desc" }]
            : { id: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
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
    const period = member ? startPeriod(todayWib(), await membershipPeriodMonths(tx)) : null;
    const customer = await tx.customer.create({
      data: {
        ...profile,
        birthDate: dateValue(profile.birthDate),
        birthDateChangedAt: profile.birthDate ? now : null,
        ...(period ? periodData(period) : {}),
        lastVisitDate: now,
        totalVisitCount: 0,
        visitCount: 0,
      },
    });
    if (member) await audit(tx, actor, "MEMBER_JOIN", customer.id);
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
    const grantedVoucher =
      filled && hasMemberBenefits(customerMembership(customer)) ? await grantOnFill(tx, id) : null;
    return { ...customer, grantedVoucher };
  });
}
/**
 * Jadikan member mulai hari ini (WIB) selama masa member di pengaturan. Juga dipakai untuk
 * memulai lagi keanggotaan yang sudah berakhir.
 */
export async function startMembership(actor: Actor, id: bigint) {
  allow(actor, operations);
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM customer WHERE id = ${id} FOR UPDATE`;
    const current = await tx.customer.findUniqueOrThrow({ where: { id } });
    if (isGeneralCustomerName(current.name))
      throw new DomainError("Pelanggan Umum tidak bisa dijadikan member.", 422);
    if (hasMemberBenefits(customerMembership(current)))
      throw new DomainError("Pelanggan ini masih member aktif. Gunakan Perpanjang.", 409);
    const period = startPeriod(todayWib(), await membershipPeriodMonths(tx));
    const customer = await tx.customer.update({ where: { id }, data: periodData(period) });
    await audit(tx, actor, "MEMBER_JOIN", id);
    return { ...customer, grantedVoucher: await grantOnFill(tx, id) };
  });
}
/**
 * Perpanjang member yang masih aktif, disambung dari tanggal berakhir. `currentUntil` harus sama
 * dengan data supaya klik ganda atau dua kasir tidak memperpanjang dua kali.
 */
export async function renewMembership(
  actor: Actor,
  id: bigint,
  { currentUntil }: z.infer<typeof membershipRenewSchema>,
) {
  allow(actor, operations);
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM customer WHERE id = ${id} FOR UPDATE`;
    const current = await tx.customer.findUniqueOrThrow({ where: { id } });
    const dates = membershipDates(current);
    const today = todayWib();
    if (!hasMemberBenefits(customerMembership(current, today)))
      throw new DomainError(
        "Keanggotaan sudah berakhir atau belum ada. Muat ulang halaman lalu daftarkan lagi.",
        409,
      );
    if (dates.memberUntil !== currentUntil)
      throw new DomainError("Data keanggotaan sudah berubah. Muat ulang halaman.", 409);
    const period = renewal(dates, today, await membershipPeriodMonths(tx));
    const customer = await tx.customer.update({ where: { id }, data: periodData(period) });
    await audit(tx, actor, "MEMBER_RENEW", id);
    return customer;
  });
}
/** Akhiri keanggotaan sekarang (mis. salah input); voucher yang sudah terbit tidak dicabut. */
export async function endMembership(actor: Actor, id: bigint) {
  allow(actor, operations);
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM customer WHERE id = ${id} FOR UPDATE`;
    const current = await tx.customer.findUniqueOrThrow({ where: { id } });
    if (!current.memberSince) throw new DomainError("Pelanggan ini bukan member.", 409);
    const customer = await tx.customer.update({
      where: { id },
      data: { memberSince: null, memberUntil: null },
    });
    await audit(tx, actor, "MEMBER_END", id);
    return customer;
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
