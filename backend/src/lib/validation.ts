import { z } from "zod";
import { jakartaParts } from "./rules.js";
z.config(z.locales.id());
const id = z.string().min(1, "Pilih data terlebih dahulu.").max(100);
const money = z.number().int().min(0).max(2_000_000_000);
const dateOfBirth = z.iso
  .date()
  .refine(
    (value) => value >= "0001-01-01" && value <= jakartaParts(new Date()).day,
    "Tanggal lahir harus valid dan tidak boleh di masa depan.",
  )
  .nullable()
  .optional();
export const phone = z
  .string()
  .regex(/^\+?[0-9]{9,15}$/, "Nomor telepon harus berisi 9 sampai 15 digit.")
  .transform((v) => (v.startsWith("0") ? `62${v.slice(1)}` : v.replace(/^\+/, "")));
export const loginSchema = z.object({
  email: z.email("Alamat email tidak valid.").transform((v) => v.toLowerCase().trim()),
  password: z.string().min(1, "Isi kata sandi.").max(128),
});
export const registerSchema = loginSchema.extend({
  name: z.string().trim().min(2, "Nama minimal 2 karakter.").max(100),
  phone,
  dateOfBirth,
  password: z.string().min(12, "Kata sandi minimal 12 karakter.").max(128),
});
export const bookingSchema = z.object({
  requestKey: z.uuid("Kunci permintaan tidak valid."),
  customerId: id.optional(),
  serviceIds: z
    .array(id)
    .min(1, "Pilih layanan.")
    .max(6)
    .refine((v) => new Set(v).size === v.length, "Layanan tidak boleh berulang."),
  startsAt: z.iso.datetime({ offset: true }),
  staffId: id.optional(),
});
export const rescheduleSchema = z.object({ startsAt: z.iso.datetime({ offset: true }) });
export const saleSchema = z.object({
  requestKey: z.uuid(),
  customerId: id.optional(),
  reservationId: id.optional(),
  items: z
    .array(
      z.object({
        id,
        kind: z.enum(["SERVICE", "PRODUCT"]),
        quantity: z.number().int().min(1).max(100),
      }),
    )
    .max(40),
  method: z.enum(["CASH", "BANK_TRANSFER", "QRIS_MANUAL"]),
  verified: z.boolean().default(false),
  tendered: money,
  redeemPoints: z.number().int().min(0).max(1_000_000).default(0),
});
export const customerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  phone,
  email: z.union([z.email(), z.literal("")]).optional(),
  dateOfBirth,
  notes: z.string().trim().max(1000).default(""),
});
export const profileSchema = customerSchema.pick({ name: true, phone: true, dateOfBirth: true });
export const customerStatusSchema = z.object({ active: z.boolean() });
const pagination = {
  page: z.coerce.number().int().min(1).max(10000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};
export const customerFiltersSchema = z
  .object({
    q: z.string().trim().max(100).default(""),
    tierId: id.optional(),
    active: z
      .enum(["true", "false"])
      .default("true")
      .transform((value) => value === "true"),
    birthdayMonth: z.coerce.number().int().min(1).max(12).optional(),
    birthdayDay: z.coerce.number().int().min(1).max(31).optional(),
    ...pagination,
  })
  .refine(
    (value) =>
      value.birthdayDay === undefined ||
      (value.birthdayMonth !== undefined &&
        value.birthdayDay <= new Date(Date.UTC(2000, value.birthdayMonth, 0)).getUTCDate()),
    "Filter tanggal ulang tahun harus disertai bulan dan tanggal yang valid.",
  );
export const treatmentHistorySchema = z
  .object({
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
    ...pagination,
  })
  .refine(
    (value) => !value.from || !value.to || value.from <= value.to,
    "Tanggal akhir harus sama atau setelah tanggal awal.",
  );
export const serviceSchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().min(5).max(1000),
  categoryId: id,
  price: money,
  duration: z.number().int().min(15).max(480).multipleOf(15),
  active: z.boolean(),
});
export const productSchema = z.object({
  name: z.string().trim().min(2).max(100),
  sku: z.string().trim().min(2).max(60),
  cost: money,
  price: money,
  threshold: z.number().int().min(0).max(10000),
  active: z.boolean(),
});
export const stockSchema = z.object({
  amount: z
    .number()
    .int()
    .min(-10000)
    .max(10000)
    .refine((n) => n !== 0),
  reason: z.string().trim().min(5).max(300),
});
export const refundSchema = z.object({
  reason: z.string().trim().min(5, "Alasan minimal 5 karakter.").max(300),
});
export const settingsSchema = z.object({
  name: z.string().trim().min(2).max(100),
  address: z.string().trim().max(500),
  whatsapp: z.union([phone, z.literal("")]),
  bufferMinutes: z.number().int().min(0).max(60),
  cancellationHours: z.number().int().min(0).max(168),
  taxBps: z.number().int().min(0).max(10000),
  earnPerRupiah: z.number().int().min(1).max(10000000),
  pointValue: z.number().int().min(1).max(100000),
  demoMode: z.boolean(),
});
export const membershipSchema = z.object({
  tierId: id,
  expiresAt: z.iso.datetime({ offset: true }).nullable(),
});
export const tierSchema = z.object({ discountBps: z.number().int().min(0).max(10000) });
export const hourSchema = z
  .object({
    weekday: z.number().int().min(0).max(6),
    opens: z.number().int().min(0).max(1439),
    closes: z.number().int().min(1).max(1439),
  })
  .refine((v) => v.opens < v.closes, "Jam tutup harus sesudah jam buka.");
export const hoursSchema = z
  .array(hourSchema.safeExtend({ closed: z.boolean() }))
  .length(7)
  .refine((v) => new Set(v.map((h) => h.weekday)).size === 7, "Hari tidak boleh berulang.");
export const staffCreateSchema = registerSchema
  .omit({ phone: true, dateOfBirth: true })
  .extend({ role: z.enum(["ADMIN", "CASHIER", "STAFF", "THERAPIST"]) });
export const staffUpdateSchema = z.object({
  active: z.boolean(),
  serviceIds: z
    .array(id)
    .max(100)
    .refine((v) => new Set(v).size === v.length),
  hours: z
    .array(hourSchema)
    .max(7)
    .refine((v) => new Set(v.map((h) => h.weekday)).size === v.length),
});
export const reservationUpdateSchema = z.union([
  z.object({
    status: z.enum(["PENDING", "CONFIRMED", "IN_PROGRESS", "COMPLETED", "CANCELLED", "NO_SHOW"]),
  }),
  rescheduleSchema,
]);
