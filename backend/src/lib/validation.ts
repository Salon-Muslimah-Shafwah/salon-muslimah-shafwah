import { z } from "zod";
import { jakartaParts } from "./rules.js";
z.config(z.locales.id());
export const idSchema = z
  .string()
  .regex(/^[1-9]\d{0,18}$/)
  .refine((v) => v.length < 19 || v <= "9223372036854775807", "ID terlalu besar.");
export const moneySchema = z
  .number()
  .finite()
  .min(0)
  .max(2_000_000_000)
  .refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 0.0001, "Maksimal dua angka desimal.");
const text = z.string().trim().min(1).max(255);
const optionalText = z.string().trim().max(255).nullable().optional();
const notes = z.string().max(4000).nullable().optional();
const day = z.iso.date();
const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
const password = z
  .string()
  .min(12)
  .refine((v) => Buffer.byteLength(v, "utf8") <= 72, "Kata sandi maksimal 72 byte.");
export const loginSchema = z.strictObject({
  username: text,
  password: z
    .string()
    .min(1)
    .max(72)
    .refine((v) => Buffer.byteLength(v, "utf8") <= 72),
});
export const adminSchema = z.strictObject({
  name: text,
  username: text,
  password,
  phoneNumber: optionalText,
});
export const customerSchema = z.strictObject({
  name: text,
  address: z.string().trim().max(255),
  phoneNumber: text,
  birthDate: day
    .refine((v) => v <= jakartaParts(new Date()).day, "Tanggal lahir tidak boleh di masa depan.")
    .nullable()
    .optional(),
});
export const staffSchema = z.strictObject({
  name: text,
  active: z.boolean().nullable().default(true),
  phoneNumber: optionalText,
  role: optionalText,
});
export const categorySchema = z.strictObject({ title: text, subTitle: optionalText, notes });
export const treatmentSchema = z.strictObject({
  title: text,
  active: z.boolean().default(true),
  categoryId: idSchema.nullable().optional(),
  priceType: z.enum(["Fixed", "Option", "Range"]),
  prices: z.array(moneySchema).min(1).max(50),
  staffCommissionType: z.literal("PERCENTAGE").nullable().default("PERCENTAGE"),
  staffCommissionValue: z.number().min(0).max(100).nullable().default(0),
});
export const packageSchema = z.strictObject({
  title: text,
  active: z.boolean().default(true),
  price: moneySchema,
  categoryId: idSchema.nullable().optional(),
  treatmentIds: z
    .array(idSchema)
    .min(1)
    .max(50)
    .refine((v) => new Set(v).size === v.length, "Treatment paket tidak boleh berulang."),
});
const item = { employeeId: idSchema, price: moneySchema.optional() };
export const saleSchema = z
  .strictObject({
    requestKey: z.uuid(),
    customerId: idSchema,
    employeeId: idSchema,
    paymentMethod: z.enum(["CASH", "TRANSFER", "QRIS"]),
    verified: z.boolean().default(false),
    notes,
    voucherId: idSchema.optional(),
    items: z
      .array(
        z.discriminatedUnion("treatmentType", [
          z.strictObject({ ...item, treatmentType: z.literal("SINGLE"), treatmentId: idSchema }),
          z.strictObject({
            ...item,
            treatmentType: z.literal("PACKAGE"),
            treatmentPackageId: idSchema,
          }),
        ]),
      )
      .min(1)
      .max(100),
  })
  .refine(
    (v) => v.paymentMethod === "CASH" || v.verified,
    "Pembayaran transfer/QRIS harus diverifikasi.",
  );
export const pageSchema = z.strictObject({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(255).optional(),
});
export const customerSegmentsSchema = z.strictObject({ to: day.optional() });
export const periodSchema = z
  .strictObject({ from: day.optional(), to: day.optional() })
  .refine((v) => !v.from || !v.to || v.from <= v.to, "Rentang tanggal tidak valid.");
export const commissionFiltersSchema = z
  .strictObject({ from: day.optional(), to: day.optional(), staffId: idSchema.optional() })
  .refine((v) => !v.from || !v.to || v.from <= v.to, "Rentang tanggal tidak valid.");
export const customerFiltersSchema = pageSchema
  .extend({
    birthdayMonth: z.coerce.number().int().min(1).max(12).optional(),
    birthdayDay: z.coerce.number().int().min(1).max(31).optional(),
  })
  .refine((v) => !v.birthdayDay || !!v.birthdayMonth, "Pilih bulan ulang tahun.");
export const historySchema = pageSchema
  .omit({ q: true })
  .extend({ from: day.optional(), to: day.optional() })
  .refine((v) => !v.from || !v.to || v.from <= v.to, "Rentang tanggal tidak valid.");
export const financeCategorySchema = z.strictObject({
  categoryId: text,
  name: text,
  active: z.boolean().nullable().default(true),
  description: notes,
  kind: optionalText,
});
const expenseCategory = {
  categoryId: optionalText,
  categoryName: optionalText,
  kind: optionalText,
};
export const expenseSchema = z.strictObject({
  amount: moneySchema,
  date: day,
  ...expenseCategory,
  notes,
  paymentMethod: z.enum(["CASH", "TRANSFER", "QRIS"]).nullable().optional(),
  receiptUrl: z.url().max(255).nullable().optional(),
  vendor: optionalText,
});
export const budgetSchema = z.strictObject({ amount: moneySchema, month, ...expenseCategory });
export const recurringSchema = z.strictObject({
  amount: moneySchema,
  name: text,
  active: z.boolean().nullable().default(true),
  frequency: z.enum(["MONTHLY", "YEARLY"]),
  ...expenseCategory,
  notes,
  paymentMethod: z.enum(["CASH", "TRANSFER", "QRIS"]).nullable().optional(),
  startDate: day.nullable().optional(),
  endDate: day.nullable().optional(),
  nextDueDate: day.nullable().optional(),
});
export const reconciliationSchema = z.strictObject({
  actualCash: moneySchema,
  expectedCash: moneySchema,
  date: day,
  cashierName: optionalText,
  notes,
});
const payrollValues = {
  baseSalary: moneySchema,
  dailySalary: moneySchema,
  fridayBonusAmount: moneySchema,
  fridayBonusEnabled: z.boolean(),
  targetBonusAmount: moneySchema,
  targetRevenue: moneySchema,
  quarterlyRewardStartMonth: month.nullable().optional(),
  expenseCategoryId: optionalText,
  expenseCategoryName: optionalText,
  expenseKind: optionalText,
};
export const payrollSettingSchema = z.strictObject({
  ...payrollValues,
  staffId: idSchema,
  quarterlyRewardAmount: moneySchema,
});
/** Rekap gaji dihitung server dari pengaturan staf dan rekap komisi; klien hanya mengirim hari kerja. */
export const payrollSchema = z.strictObject({
  staffId: idSchema,
  month,
  workDays: z.number().int().min(0).max(31),
  notes,
  payDate: day.nullable().optional(),
});
export const payrollPreviewSchema = z.strictObject({ month });
export const payrollAdjustmentSchema = z.strictObject({
  amount: moneySchema,
  date: day,
  title: text,
  notes,
});
export const payrollPaymentSchema = z.strictObject({ paymentMethod: z.enum(["CASH", "TRANSFER"]) });
export const voucherTemplateSchema = z.strictObject({
  name: text,
  active: z.boolean().default(true),
  description: notes,
  discountType: z.enum(["PERCENTAGE", "FIXED_AMOUNT"]),
  discountValue: moneySchema,
  minimumTransaction: moneySchema,
  validityDays: z.number().int().min(1).max(3660),
  appliesToAll: z.boolean(),
  treatmentIds: z.array(idSchema).max(100).default([]),
  packageIds: z.array(idSchema).max(100).default([]),
});
export const issueVoucherSchema = z.strictObject({ customerId: idSchema, templateId: idSchema });
