import type { z } from "zod";
import { db } from "../db.js";
import { allow, DomainError, operations, type Actor } from "../lib/rules.js";
import { productSchema, serviceSchema, stockSchema } from "../lib/validation.js";

export function listServices(categoryId?: string) {
  return db.service.findMany({
    where: { active: true, ...(categoryId ? { categoryId } : {}) },
    include: { category: true },
    orderBy: [{ category: { name: "asc" } }, { name: "asc" }],
  });
}

export async function getCatalog(actor: Actor) {
  allow(actor, operations);
  const [services, products, categories, tiers, settings] = await Promise.all([
    db.service.findMany({ orderBy: { name: "asc" } }),
    db.product.findMany({ orderBy: { name: "asc" } }),
    db.serviceCategory.findMany(),
    db.membershipTier.findMany(),
    db.businessSettings.findUniqueOrThrow({ where: { id: 1 } }),
  ]);
  const visibleProducts = products.map((product) => ({
    ...product,
    cost: actor.role === "OWNER" ? product.cost : null,
  }));
  return { services, products: visibleProducts, categories, tiers, settings };
}

export async function saveService(
  actor: Actor,
  data: Partial<z.infer<typeof serviceSchema>>,
  id?: string,
) {
  allow(actor, ["OWNER"]);
  return db.$transaction(async (tx) => {
    const service = id
      ? await tx.service.update({ where: { id }, data })
      : await tx.service.create({ data: serviceSchema.parse(data) });
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: id ? "SERVICE_UPDATED" : "SERVICE_CREATED",
        entityId: service.id,
        detail: data,
      },
    });
    return service;
  });
}

export async function saveProduct(
  actor: Actor,
  data: Partial<z.infer<typeof productSchema>>,
  id?: string,
) {
  allow(actor, ["OWNER"]);
  return db.$transaction(async (tx) => {
    const product = id
      ? await tx.product.update({ where: { id }, data })
      : await tx.product.create({ data: productSchema.parse(data) });
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: id ? "PRODUCT_UPDATED" : "PRODUCT_CREATED",
        entityId: product.id,
        detail: data,
      },
    });
    return product;
  });
}

export async function adjustStock(actor: Actor, id: string, data: z.infer<typeof stockSchema>) {
  allow(actor, ["OWNER"]);
  return db.$transaction(async (tx) => {
    const changed = await tx.product.updateMany({
      where: { id, stock: { gte: Math.max(0, -data.amount) } },
      data: { stock: { increment: data.amount } },
    });
    if (!changed.count) throw new DomainError("Produk tidak ada atau stok tidak cukup.", 409);
    const movement = await tx.inventoryMovement.create({
      data: { productId: id, kind: "ADJUSTMENT", ...data },
    });
    await tx.auditLog.create({
      data: { actorId: actor.id, action: "STOCK_ADJUSTED", entityId: id, detail: data },
    });
    return movement;
  });
}
