import { createHash } from "node:crypto";
import type { Prisma } from "@prisma/client";
import type { z } from "zod";
import { db } from "../db.js";
import {
  allow,
  cents,
  DomainError,
  operations,
  treatmentPrice,
  treatmentPrices,
  voucherCovers,
  voucherDiscount,
  wallTime,
  type Actor,
} from "../lib/rules.js";
import type { saleSchema, historySchema } from "../lib/validation.js";
import { lockOpenAppointment } from "./appointments.js";

export const saleInclude = {
  items: { include: { treatment: true, package: true, staff: true } },
  customer: true,
  staff: true,
  usedVouchers: true,
} satisfies Prisma.CustomerTransactionInclude;
export async function listSales(actor: Actor, filters: z.infer<typeof historySchema>) {
  allow(actor, operations);
  const { page, limit, from, to } = filters;
  const where = {
    date: {
      ...(from ? { gte: new Date(`${from}T00:00:00Z`) } : {}),
      ...(to ? { lt: new Date(new Date(`${to}T00:00:00Z`).getTime() + 86400000) } : {}),
    },
  };
  const [data, total] = await db.$transaction([
    db.customerTransaction.findMany({
      where,
      include: saleInclude,
      orderBy: [{ date: "desc" }, { id: "desc" }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    db.customerTransaction.count({ where }),
  ]);
  return { data, total, page, limit };
}
export async function getSale(actor: Actor, id: bigint) {
  allow(actor, operations);
  return db.customerTransaction.findUniqueOrThrow({ where: { id }, include: saleInclude });
}
export async function createSale(actor: Actor, data: z.infer<typeof saleSchema>) {
  allow(actor, operations);
  const digest = createHash("sha256").update(JSON.stringify(data)).digest("hex");
  return db.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${data.requestKey}, 0))`;
      const previous = await tx.posAudit.findUnique({ where: { requestKey: data.requestKey } });
      if (previous) {
        if (previous.adminId !== actor.id || previous.requestDigest !== digest)
          throw new DomainError(
            "Transaksi ini sudah tersimpan di percobaan sebelumnya. Perubahan sesudahnya belum tercatat.",
            409,
            { saleId: previous.entityId },
          );
        return tx.customerTransaction.findUniqueOrThrow({
          where: { id: previous.entityId },
          include: saleInclude,
        });
      }
      const customerId = BigInt(data.customerId),
        employeeId = BigInt(data.employeeId);
      await tx.$queryRaw`SELECT id FROM customer WHERE id = ${customerId} FOR UPDATE`;
      await tx.customer.findUniqueOrThrow({ where: { id: customerId } });
      const appointmentId = data.appointmentId ? BigInt(data.appointmentId) : null;
      if (appointmentId) await lockOpenAppointment(tx, appointmentId);
      const staffIds = [...new Set([employeeId, ...data.items.map((v) => BigInt(v.employeeId))])];
      const staff = await tx.staff.findMany({ where: { id: { in: staffIds }, active: true } });
      if (staff.length !== staffIds.length)
        throw new DomainError("Staf tidak ditemukan atau tidak aktif.", 422);
      const items = [];
      for (const item of data.items) {
        let price: number;
        let commissionPercent: number | null;
        if (item.treatmentType === "SINGLE") {
          const treatment = await tx.treatment.findUniqueOrThrow({
            where: { id: BigInt(item.treatmentId) },
          });
          if (!treatment.active) throw new DomainError("Treatment tidak aktif.", 409);
          price = treatmentPrice(
            treatment.priceType,
            treatmentPrices(treatment.prices),
            item.price,
          );
          commissionPercent = treatment.staffCommissionValue;
        } else {
          const pack = await tx.treatmentPackage.findUniqueOrThrow({
            where: { id: BigInt(item.treatmentPackageId) },
          });
          if (!pack.active || (item.price !== undefined && item.price !== pack.price))
            throw new DomainError("Harga paket tidak sesuai atau paket tidak aktif.", 422);
          price = pack.price;
          const [commission] = await tx.$queryRaw<{ percent: number | null }[]>`
            SELECT package_commission_percent(${pack.id}, ${price}::float8) AS percent`;
          commissionPercent = commission.percent;
        }
        cents(price);
        items.push({
          price,
          treatmentType: item.treatmentType,
          employeeId: BigInt(item.employeeId),
          treatmentId: item.treatmentType === "SINGLE" ? BigInt(item.treatmentId) : null,
          treatmentPackageId:
            item.treatmentType === "PACKAGE" ? BigInt(item.treatmentPackageId) : null,
          commissionPercent,
        });
      }
      const subtotal = items.reduce((sum, item) => sum + cents(item.price), 0) / 100;
      cents(subtotal);
      const now = wallTime();
      let discount = 0;
      let voucherId: bigint | null = null;
      if (data.voucherId) {
        voucherId = BigInt(data.voucherId);
        await tx.$queryRaw`SELECT id FROM member_voucher WHERE id = ${voucherId} FOR UPDATE`;
        const voucher = await tx.memberVoucher.findUniqueOrThrow({
          where: { id: voucherId },
          include: { template: true, treatments: true, packages: true },
        });
        if (
          voucher.customerId !== customerId ||
          voucher.status !== "ACTIVE" ||
          voucher.expiresAt <= now
        )
          throw new DomainError(
            "Voucher bukan milik pelanggan, sudah dipakai, atau kedaluwarsa.",
            409,
          );
        const scope = {
          appliesToAll: voucher.snapshotAppliesToAll ?? voucher.template.appliesToAll,
          treatmentIds: voucher.treatments.map((t) => t.treatmentId),
          packageIds: voucher.packages.map((p) => p.treatmentPackageId),
        };
        const eligible =
          items
            .filter((item) => voucherCovers(scope, item))
            .reduce((sum, item) => sum + cents(item.price), 0) / 100;
        discount = voucherDiscount(
          subtotal,
          eligible,
          voucher.snapshotDiscountType ?? voucher.template.discountType,
          voucher.snapshotDiscountValue ?? voucher.template.discountValue,
          voucher.snapshotMinTrx ?? voucher.template.minimumTransaction,
        );
      }
      const sale = await tx.customerTransaction.create({
        data: {
          customerId,
          employeeId,
          date: now,
          paymentMethod: data.paymentMethod,
          notes: data.notes,
          actualPrice: (cents(subtotal) - cents(discount)) / 100,
          voucherDiscountAmount: discount,
          items: { create: items },
        },
      });
      if (appointmentId)
        await tx.appointment.update({
          where: { id: appointmentId },
          data: { status: "DONE", transactionId: sale.id, updatedAt: now },
        });
      if (voucherId)
        await tx.memberVoucher.update({
          where: { id: voucherId },
          data: { status: "USED", usedTransactionId: sale.id },
        });
      await tx.customer.update({
        where: { id: customerId },
        data: {
          lastVisitDate: now,
          visitCount: { increment: 1 },
          totalVisitCount: { increment: 1 },
        },
      });
      await tx.posAudit.create({
        data: {
          adminId: actor.id,
          action: "TRANSACTION_CREATED",
          entityId: sale.id,
          requestKey: data.requestKey,
          requestDigest: digest,
        },
      });
      return tx.customerTransaction.findUniqueOrThrow({
        where: { id: sale.id },
        include: saleInclude,
      });
    },
    { timeout: 15000 },
  );
}
