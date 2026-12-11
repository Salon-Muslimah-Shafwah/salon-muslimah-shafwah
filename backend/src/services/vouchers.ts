import { randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import type { z } from "zod";
import { db } from "../db.js";
import { allow, BIRTHDAY_TEMPLATE_NAME, DomainError, wallTime, type Actor } from "../lib/rules.js";
import type { voucherTemplateSchema, issueVoucherSchema } from "../lib/validation.js";

export async function listTemplates(actor: Actor) {
  allow(actor, ["OWNER"]);
  return db.voucherTemplate.findMany({
    include: { treatments: true, packages: true },
    orderBy: { id: "desc" },
  });
}
export async function saveTemplate(
  actor: Actor,
  data: z.infer<typeof voucherTemplateSchema>,
  id?: bigint,
) {
  allow(actor, ["OWNER"]);
  if (data.discountType === "PERCENTAGE" && data.discountValue > 100)
    throw new DomainError("Diskon persentase maksimal 100.", 422);
  if (!data.appliesToAll && !data.treatmentIds.length && !data.packageIds.length)
    throw new DomainError("Pilih treatment/paket yang berlaku untuk voucher.", 422);
  const { treatmentIds, packageIds, ...values } = data;
  return db.$transaction(async (tx) => {
    const row = id
      ? await tx.voucherTemplate.update({ where: { id }, data: values })
      : await tx.voucherTemplate.create({ data: { ...values, createdAt: wallTime() } });
    if (id) {
      await tx.voucherTemplateTreatment.deleteMany({ where: { voucherTemplateId: id } });
      await tx.voucherTemplatePackage.deleteMany({ where: { voucherTemplateId: id } });
    }
    await tx.voucherTemplateTreatment.createMany({
      data: [...new Set(treatmentIds)].map((v) => ({
        voucherTemplateId: row.id,
        treatmentId: BigInt(v),
      })),
    });
    await tx.voucherTemplatePackage.createMany({
      data: [...new Set(packageIds)].map((v) => ({
        voucherTemplateId: row.id,
        treatmentPackageId: BigInt(v),
      })),
    });
    return tx.voucherTemplate.findUniqueOrThrow({
      where: { id: row.id },
      include: { treatments: true, packages: true },
    });
  });
}
type TemplateWithItems = Prisma.VoucherTemplateGetPayload<{
  include: { treatments: true; packages: true };
}>;

/** Data voucher pelanggan dengan snapshot aturan template saat diterbitkan. */
export function voucherData(
  template: TemplateWithItems,
  customerId: bigint,
  assignedAt: Date,
  expiresAt: Date,
): Prisma.MemberVoucherUncheckedCreateInput {
  return {
    customerId,
    templateId: template.id,
    assignedAt,
    expiresAt,
    code: randomUUID(),
    status: "ACTIVE",
    snapshotAppliesToAll: template.appliesToAll,
    snapshotDescription: template.description,
    snapshotDiscountType: template.discountType,
    snapshotDiscountValue: template.discountValue,
    snapshotMinTrx: template.minimumTransaction,
    snapshotName: template.name,
    snapshotValidityDays: template.validityDays,
    treatments: { create: template.treatments.map((v) => ({ treatmentId: v.treatmentId })) },
    packages: {
      create: template.packages.map((v) => ({ treatmentPackageId: v.treatmentPackageId })),
    },
  };
}
export async function issueVoucher(actor: Actor, data: z.infer<typeof issueVoucherSchema>) {
  allow(actor, ["OWNER"]);
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM voucher_template WHERE id = ${BigInt(data.templateId)} FOR SHARE`;
    const template = await tx.voucherTemplate.findUniqueOrThrow({
      where: { id: BigInt(data.templateId) },
      include: { treatments: true, packages: true },
    });
    if (!template.active) throw new DomainError("Template voucher tidak aktif.", 409);
    // Voucher ulang tahun punya aturan sendiri (member, masa ultah, sekali setahun).
    if (template.name === BIRTHDAY_TEMPLATE_NAME)
      throw new DomainError(
        "Voucher ulang tahun diterbitkan lewat /customers/{id}/birthday-voucher.",
        409,
      );
    const assignedAt = wallTime();
    return tx.memberVoucher.create({
      data: voucherData(
        template,
        BigInt(data.customerId),
        assignedAt,
        new Date(assignedAt.getTime() + template.validityDays * 86400000),
      ),
    });
  });
}
export async function listVouchers(actor: Actor, customerId: bigint) {
  allow(actor, ["OWNER"]);
  await db.memberVoucher.updateMany({
    where: { customerId, status: "ACTIVE", expiresAt: { lte: wallTime() } },
    data: { status: "EXPIRED" },
  });
  return db.memberVoucher.findMany({
    where: { customerId },
    include: { treatments: true, packages: true },
    orderBy: { id: "desc" },
  });
}
