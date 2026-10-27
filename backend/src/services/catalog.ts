import type { z } from "zod";
import { db } from "../db.js";
import { allow, DomainError, operations, type Actor } from "../lib/rules.js";
import { categorySchema, treatmentSchema, packageSchema } from "../lib/validation.js";

export async function listServices(categoryId?: bigint) {
  return db.treatment.findMany({
    where: { active: true, ...(categoryId ? { categoryId } : {}) },
    include: { category: true },
    orderBy: { title: "asc" },
  });
}
export async function getCatalog(actor: Actor) {
  allow(actor, ["OWNER"]);
  const [treatments, categories, packages] = await Promise.all([
    db.treatment.findMany({ include: { category: true }, orderBy: { title: "asc" } }),
    db.treatmentCategory.findMany({ orderBy: { title: "asc" } }),
    db.treatmentPackage.findMany({
      include: { items: { include: { treatment: true } } },
      orderBy: { title: "asc" },
    }),
  ]);
  return {
    treatments,
    categories,
    packages,
  };
}
export async function saveCategory(
  actor: Actor,
  data: z.infer<typeof categorySchema>,
  id?: bigint,
) {
  allow(actor, ["OWNER"]);
  return id
    ? db.treatmentCategory.update({ where: { id }, data })
    : db.treatmentCategory.create({ data });
}
export async function saveService(
  actor: Actor,
  input: z.infer<typeof treatmentSchema>,
  id?: bigint,
) {
  allow(actor, ["OWNER"]);
  if (
    (input.priceType === "Fixed" && input.prices.length !== 1) ||
    (input.priceType === "Range" &&
      (input.prices.length !== 2 || input.prices[0] > input.prices[1]))
  )
    throw new DomainError(
      "Tarif Fixed memerlukan satu harga; Range memerlukan minimum dan maksimum.",
      422,
    );
  const data = {
    ...input,
    prices: JSON.stringify(input.prices),
    categoryId: input.categoryId ? BigInt(input.categoryId) : null,
  };
  return id ? db.treatment.update({ where: { id }, data }) : db.treatment.create({ data });
}
export async function savePackage(actor: Actor, input: z.infer<typeof packageSchema>, id?: bigint) {
  allow(actor, ["OWNER"]);
  const { treatmentIds, ...values } = input;
  return db.$transaction(async (tx) => {
    const data = { ...values, categoryId: input.categoryId ? BigInt(input.categoryId) : null };
    const row = id
      ? await tx.treatmentPackage.update({ where: { id }, data })
      : await tx.treatmentPackage.create({ data });
    if (id) await tx.treatmentPackageItem.deleteMany({ where: { packageId: id } });
    await tx.treatmentPackageItem.createMany({
      data: treatmentIds.map((treatmentId) => ({
        packageId: row.id,
        treatmentId: BigInt(treatmentId),
      })),
    });
    return tx.treatmentPackage.findUniqueOrThrow({
      where: { id: row.id },
      include: { items: true },
    });
  });
}
export async function listPackages(actor: Actor) {
  allow(actor, operations);
  return db.treatmentPackage.findMany({
    include: { items: { include: { treatment: true } } },
    orderBy: { title: "asc" },
  });
}
