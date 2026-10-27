import { randomUUID } from "node:crypto";
import type { z } from "zod";
import type { saleSchema } from "../lib/validation.js";
import {
  allocateLineTotals,
  allow,
  DomainError,
  operations,
  owns,
  priceSale,
  type Actor,
} from "../lib/rules.js";
import { db } from "../db.js";
import { customerLock } from "./customers.js";

export function listSales(actor: Actor) {
  allow(actor, [...operations, "CUSTOMER"]);
  return db.sale.findMany({
    where: actor.role === "CUSTOMER" ? { customerId: actor.customerId ?? "none" } : {},
    include: { customer: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
}

export async function getSale(actor: Actor, id: string) {
  allow(actor, [...operations, "CUSTOMER"]);
  const sale = await db.sale.findUnique({
    where: { id },
    include: { items: true, payments: true, customer: { select: { name: true } } },
  });
  if (!sale) throw new DomainError("Invoice tidak ditemukan.", 404);
  if (actor.role === "CUSTOMER") {
    if (!sale.customerId) throw new DomainError("Akses ditolak.", 403);
    owns(actor, sale.customerId);
  }
  return sale;
}

export async function createSale(actor: Actor, data: z.infer<typeof saleSchema>) {
  allow(actor, operations);
  return db.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtextextended(${"sale:" + data.requestKey}, 0))`;
      const reservation = data.reservationId
        ? await tx.reservation.findUnique({
            where: { id: data.reservationId },
            include: { services: { orderBy: { position: "asc" } } },
          })
        : null;
      if (data.reservationId && !reservation)
        throw new DomainError("Reservasi tidak ditemukan.", 404);
      if (reservation && data.customerId && data.customerId !== reservation.customerId)
        throw new DomainError("Pelanggan tidak sesuai reservasi.");
      const customerId = reservation?.customerId ?? data.customerId;
      const customer = customerId ? await customerLock(tx, customerId) : null;
      const existing = await tx.sale.findUnique({ where: { requestKey: data.requestKey } });
      if (existing) {
        if (existing.createdBy !== actor.id)
          throw new DomainError("Kunci permintaan sudah digunakan.", 409);
        return existing;
      }
      if (customer && !customer.active) throw new DomainError("Pelanggan sudah diarsipkan.", 409);
      if (reservation) {
        await tx.$queryRaw`SELECT id FROM "Reservation" WHERE id = ${reservation.id} FOR UPDATE`;
        const fresh = await tx.reservation.findUniqueOrThrow({
          where: { id: reservation.id },
          include: { sale: true },
        });
        if (fresh.sale || fresh.status !== "COMPLETED")
          throw new DomainError("Reservasi harus selesai dan belum memiliki transaksi.", 409);
      }
      const duplicate = new Set(data.items.map((i) => `${i.kind}:${i.id}`));
      if (duplicate.size !== data.items.length)
        throw new DomainError("Gabungkan jumlah item yang sama.");
      const productIds = data.items
        .filter((i) => i.kind === "PRODUCT")
        .map((i) => i.id)
        .sort();
      for (const id of productIds)
        await tx.$queryRaw`SELECT id FROM "Product" WHERE id = ${id} FOR UPDATE`;
      const products = await tx.product.findMany({
        where: { id: { in: productIds }, active: true },
      });
      const serviceIds = data.items.filter((i) => i.kind === "SERVICE").map((i) => i.id);
      if (reservation && serviceIds.length)
        throw new DomainError("Layanan reservasi sudah termasuk otomatis.");
      const services = await tx.service.findMany({
        where: { id: { in: serviceIds }, active: true },
      });
      if (products.length !== productIds.length || services.length !== serviceIds.length)
        throw new DomainError("Item tidak tersedia.");
      const lines: {
        serviceId?: string;
        productId?: string;
        name: string;
        unitPrice: number;
        quantity: number;
      }[] = reservation
        ? reservation.services.map((s) => ({
            serviceId: s.serviceId,
            name: s.name,
            unitPrice: s.unitPrice,
            quantity: 1,
          }))
        : [];
      for (const item of data.items) {
        const source =
          item.kind === "PRODUCT"
            ? products.find((p) => p.id === item.id)!
            : services.find((s) => s.id === item.id)!;
        if (
          item.kind === "PRODUCT" &&
          products.find((p) => p.id === item.id)!.stock < item.quantity
        )
          throw new DomainError(`Stok ${source.name} tidak mencukupi.`, 409);
        lines.push({
          ...(item.kind === "PRODUCT" ? { productId: item.id } : { serviceId: item.id }),
          name: source.name,
          unitPrice: source.price,
          quantity: item.quantity,
        });
      }
      const settings = await tx.businessSettings.findUniqueOrThrow({ where: { id: 1 } });
      const membership = customerId
        ? await tx.customerMembership.findUnique({ where: { customerId }, include: { tier: true } })
        : null;
      const tier =
        membership && (!membership.expiresAt || membership.expiresAt > new Date())
          ? membership.tier
          : null;
      const balance = customerId
        ? ((
            await tx.loyaltyPointTransaction.aggregate({
              where: { customerId },
              _sum: { amount: true },
            })
          )._sum.amount ?? 0)
        : 0;
      if (data.redeemPoints > balance) throw new DomainError("Saldo poin tidak mencukupi.");
      const totals = priceSale(
        lines,
        tier?.discountBps ?? 0,
        settings.taxBps,
        data.redeemPoints,
        settings.pointValue,
        settings.earnPerRupiah,
      );
      if (data.tendered < totals.total)
        throw new DomainError("Pembayaran kurang dari total tagihan.");
      if (data.method !== "CASH" && (!data.verified || data.tendered !== totals.total))
        throw new DomainError(
          "Pembayaran transfer/QRIS manual harus diverifikasi dan sesuai tagihan.",
        );
      const items = allocateLineTotals(lines, totals.discount, totals.tax);
      const sale = await tx.sale.create({
        data: {
          invoice: `SHF-${new Date().toISOString().slice(0, 10).replaceAll("-", "")}-${randomUUID().replaceAll("-", "").toUpperCase()}`,
          requestKey: data.requestKey,
          createdBy: actor.id,
          customerId,
          reservationId: reservation?.id,
          ...totals,
          earnedPoints: customerId ? totals.earnedPoints : 0,
          membershipName: tier?.name,
          discountBps: tier?.discountBps ?? 0,
          pointValue: settings.pointValue,
          redeemedPoints: data.redeemPoints,
          items: { create: items },
          payments: {
            create: {
              kind: "PAYMENT",
              method: data.method,
              amount: totals.total,
              tendered: data.tendered,
            },
          },
        },
      });
      for (const line of lines.filter((l) => l.productId)) {
        const changed = await tx.product.updateMany({
          where: { id: line.productId!, stock: { gte: line.quantity } },
          data: { stock: { decrement: line.quantity } },
        });
        if (changed.count !== 1) throw new DomainError("Stok berubah. Silakan ulangi.", 409);
        await tx.inventoryMovement.create({
          data: {
            productId: line.productId!,
            saleId: sale.id,
            kind: "SALE",
            amount: -line.quantity,
            reason: "Penjualan lunas",
          },
        });
      }
      if (customerId) {
        if (data.redeemPoints)
          await tx.loyaltyPointTransaction.create({
            data: { customerId, saleId: sale.id, kind: "REDEEM", amount: -data.redeemPoints },
          });
        if (totals.earnedPoints)
          await tx.loyaltyPointTransaction.create({
            data: { customerId, saleId: sale.id, kind: "EARN", amount: totals.earnedPoints },
          });
      }
      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: "SALE_PAID",
          entityId: sale.id,
          detail: { total: sale.total, method: data.method },
        },
      });
      return sale;
    },
    { timeout: 15000 },
  );
}

export async function refundSale(actor: Actor, id: string, reason: string) {
  allow(actor, ["OWNER"]);
  return db.$transaction(async (tx) => {
    const initial = await tx.sale.findUnique({ where: { id } });
    if (!initial) throw new DomainError("Transaksi tidak ditemukan.", 404);
    if (initial.customerId) await customerLock(tx, initial.customerId);
    await tx.$queryRaw`SELECT id FROM "Sale" WHERE id = ${id} FOR UPDATE`;
    const sale = await tx.sale.findUniqueOrThrow({
      where: { id },
      include: { items: true, payments: true },
    });
    if (sale.status === "REFUNDED") return sale;
    if (sale.customerId) {
      const balance =
        (
          await tx.loyaltyPointTransaction.aggregate({
            where: { customerId: sale.customerId },
            _sum: { amount: true },
          })
        )._sum.amount ?? 0;
      const reversal = sale.redeemedPoints - sale.earnedPoints;
      if (balance + reversal < 0)
        throw new DomainError(
          "Poin transaksi sudah dipakai. Selesaikan pengembalian transaksi terkait terlebih dahulu.",
          409,
        );
      if (reversal)
        await tx.loyaltyPointTransaction.create({
          data: { saleId: id, customerId: sale.customerId, kind: "REFUND", amount: reversal },
        });
    }
    for (const item of sale.items
      .filter((i) => i.productId)
      .sort((a, b) => a.productId!.localeCompare(b.productId!))) {
      await tx.product.update({
        where: { id: item.productId! },
        data: { stock: { increment: item.quantity } },
      });
      await tx.inventoryMovement.create({
        data: {
          productId: item.productId!,
          saleId: id,
          kind: "REFUND",
          amount: item.quantity,
          reason,
        },
      });
    }
    await tx.payment.create({
      data: {
        saleId: id,
        kind: "REFUND",
        method: sale.payments.find((p) => p.kind === "PAYMENT")!.method,
        amount: -sale.total,
        tendered: sale.total,
      },
    });
    const refunded = await tx.sale.update({
      where: { id },
      data: { status: "REFUNDED", refundedAt: new Date(), refundReason: reason },
    });
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "SALE_REFUNDED",
        entityId: id,
        detail: { reason, total: sale.total },
      },
    });
    return refunded;
  });
}
