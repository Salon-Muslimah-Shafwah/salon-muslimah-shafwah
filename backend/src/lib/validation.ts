import { z } from "zod";
import { APPOINTMENT_SLOTS, CASH_DENOMINATIONS, jakartaParts, normalizePhone } from "./rules.js";
import { WHATSAPP_STATUSES } from "./whatsapp-messages.js";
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
/** PostgreSQL dan JavaScript berbeda soal tahun ekstrem (0001, 9999), dan salon tidak memakainya. */
const day = z.iso
  .date("Tanggal tidak valid.")
  .refine((v) => v >= "1900-01-01" && v < "2101-01-01", "Tanggal tidak valid.");
const month = z.string().regex(/^(19|20)\d{2}-(0[1-9]|1[0-2])$/, "Bulan tidak valid.");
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
/** Ubah akun admin. Mengganti username atau kata sandi harus disertai kata sandi sekarang. */
export const accountUpdateSchema = adminSchema
  .partial()
  .extend({ currentPassword: z.string().min(1).max(72).optional() })
  .refine((v) => (!v.password && !v.username) || !!v.currentPassword, {
    path: ["currentPassword"],
    message: "Isi kata sandi sekarang.",
  });
/** Owner menambah akun login lain (Kelola akun). */
export const adminCreateSchema = adminSchema;
/** Owner mengubah akun lain: nama, username, reset kata sandi, atau aktif/nonaktif. */
export const adminUpdateSchema = adminSchema
  .partial()
  .extend({ active: z.boolean().optional() })
  .refine((v) => Object.keys(v).length > 0, "Tidak ada perubahan.");
export const customerSchema = z.strictObject({
  name: text,
  address: z.string().trim().max(255),
  phoneNumber: text,
  birthDate: day
    .refine((v) => v <= jakartaParts(new Date()).day, "Tanggal lahir tidak boleh di masa depan.")
    .nullable()
    .optional(),
});
/** Tambah pelanggan; `member: true` langsung menandainya member mulai hari ini. */
export const customerCreateSchema = customerSchema.extend({ member: z.boolean().default(false) });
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
  priceLabels: z
    .array(z.string().trim().min(1).max(30))
    .min(1)
    .max(50)
    .nullable()
    .default(null)
    .describe(
      "Nama tiap pilihan harga (mis. S/M/L/XL), urut sama dengan prices; hanya untuk Option",
    ),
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
    /** Reservasi yang dilayani transaksi ini; ditandai Selesai saat transaksi tersimpan. */
    appointmentId: idSchema.optional(),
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
const whatsapp = z
  .string()
  .trim()
  .max(32)
  .transform(normalizePhone)
  .refine((v) => /^08\d{8,12}$/.test(v), "Nomor WhatsApp belum valid.");
const appointmentItems = z
  .array(
    z.union([
      z.strictObject({ treatmentId: idSchema }),
      z.strictObject({ treatmentPackageId: idSchema }),
    ]),
  )
  .min(1, "Pilih minimal 1 layanan.")
  .max(10, "Maksimal 10 layanan per reservasi.")
  .refine(
    (v) =>
      new Set(v.map((i) => ("treatmentId" in i ? `t${i.treatmentId}` : `p${i.treatmentPackageId}`)))
        .size === v.length,
    "Layanan tidak boleh berulang.",
  );
const appointment = {
  customerName: z.string().trim().min(1, "Isi nama lengkap.").max(100),
  phoneNumber: whatsapp,
  date: day,
  staffId: idSchema.nullable().optional(),
  notes: z.string().trim().max(500).nullable().optional(),
  items: appointmentItems,
};
/** Pertanyaan ke chatbot, dari halaman publik maupun kasir. */
export const publicChatSchema = z.strictObject({
  message: z
    .string("Tulis pertanyaan dulu.")
    .trim()
    .min(1, "Tulis pertanyaan dulu.")
    .max(1000, "Pertanyaan maksimal 1.000 karakter."),
  sessionId: z.uuid().optional(),
});

/** Formulir publik /janji-temu dan chatbot: jam harus salah satu slot. */
export const publicAppointmentSchema = z.strictObject({
  ...appointment,
  time: z.enum(APPOINTMENT_SLOTS, "Pilih jam yang tersedia."),
  source: z.enum(["FORM", "CHATBOT"]).default("FORM"),
  consent: z.literal(true, "Setujui penggunaan data untuk keperluan reservasi."),
});
const staffTime = z
  .string()
  .regex(/^(0[7-9]|1\d|20):(00|15|30|45)$/, "Jam antara 07.00–20.45, kelipatan 15 menit.");
/** Dicatat kasir dari WhatsApp, Google Maps atau telepon: jam bebas kelipatan 15 menit. */
export const staffAppointmentSchema = z.strictObject({
  ...appointment,
  time: staffTime,
  source: z.enum(["WHATSAPP", "GOOGLE_MAPS", "PHONE"]),
  /** Member yang dipilih kasir. Tanpa ini, reservasi ditautkan lewat nomor yang sama. */
  customerId: idSchema.nullable().optional(),
});
/** false = reservasi berubah tanpa mengabari pelanggan lewat WhatsApp otomatis. */
const notify = z.boolean().default(true);
export const appointmentStatusSchema = z.discriminatedUnion("status", [
  z.strictObject({ status: z.literal("CONFIRMED"), notify }),
  z.strictObject({
    status: z.literal("CANCELLED"),
    reason: z.string().trim().min(1, "Isi alasan pembatalan.").max(500),
    notify,
  }),
]);
/** Ubah Jadwal: ketiganya selalu dikirim; staffId null = stylist bebas. */
export const appointmentScheduleSchema = z.strictObject({
  date: day,
  time: staffTime,
  staffId: idSchema.nullable(),
  notify,
});
/** Token di tautan konfirmasi pelanggan. */
export const confirmTokenSchema = z
  .string()
  .regex(/^[\w-]{32}$/, "Tautan konfirmasi tidak lengkap. Buka lagi dari pesan WhatsApp.");
/** Permintaan tanpa isian. */
export const emptySchema = z.strictObject({});
/** Jenis pesan WhatsApp otomatis yang dikirim dan jam pengingat H-1. */
export const whatsappSettingsSchema = z.strictObject({
  sendConfirmed: z.boolean(),
  sendCancelled: z.boolean(),
  sendRescheduled: z.boolean(),
  sendReminder: z.boolean(),
  autoCancel: z.boolean(),
  reminderTime: z.string().regex(/^(0[89]|1[0-8]):00$/, "Jam pengingat antara 08.00 dan 18.00."),
});
export const whatsappTestSchema = z.strictObject({ phoneNumber: whatsapp });
export const whatsappHistorySchema = z.strictObject({
  status: z.enum(WHATSAPP_STATUSES).exclude(["SENDING"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export const appointmentSettingsSchema = z.strictObject({
  slotCapacity: z
    .number("Isi kuota per jam.")
    .int("Kuota harus bilangan bulat.")
    .min(1, "Kuota minimal 1.")
    .max(20, "Kuota maksimal 20."),
});
/** Tutup tanggal (time null) atau satu jam untuk reservasi publik. */
export const appointmentClosureSchema = z.strictObject({
  date: day,
  time: z.enum(APPOINTMENT_SLOTS, "Pilih jam yang tersedia.").nullable(),
  reason: z.string().trim().max(100, "Alasan maksimal 100 karakter.").nullable().optional(),
});
export const appointmentDaySchema = z.strictObject({ date: day.optional() });
export const appointmentMonthSchema = z.strictObject({ month });
const denominationKeys = CASH_DENOMINATIONS.map(String) as [string, ...string[]];
/** Rincian hitungan uang: lembar per pecahan + total koin. Jumlahnya harus sama dengan uang di laci. */
const denominations = z.strictObject({
  counts: z.partialRecord(z.enum(denominationKeys), z.number().int().min(0).max(10000)),
  coins: moneySchema.default(0),
});
export function denominationTotal(value: z.infer<typeof denominations>) {
  const notes = Object.entries(value.counts).reduce(
    (sum, [key, count]) => sum + Number(key) * (count ?? 0),
    0,
  );
  return notes + Math.round(value.coins * 100) / 100;
}
const closingValues = z.strictObject({
  openingCashMode: z.enum(["AUTO", "MANUAL"]),
  openingCash: moneySchema.nullable().optional(),
  cashOut: moneySchema.default(0),
  cashOutNote: z.string().trim().max(500).nullable().optional(),
  actualCash: moneySchema,
  denominations: denominations.nullable().optional(),
  qrisChecked: z.boolean().default(false),
  transferChecked: z.boolean().default(false),
  notes: z.string().trim().max(1000).nullable().optional(),
});
function checkClosing(value: z.infer<typeof closingValues>, ctx: z.RefinementCtx) {
  if (value.openingCashMode === "MANUAL" && value.openingCash == null)
    ctx.addIssue({ code: "custom", path: ["openingCash"], message: "Isi modal awal." });
  if (value.cashOut > 0 && !value.cashOutNote)
    ctx.addIssue({
      code: "custom",
      path: ["cashOutNote"],
      message: "Isi keterangan kas keluar.",
    });
  if (
    value.denominations &&
    Math.round(denominationTotal(value.denominations) * 100) !== Math.round(value.actualCash * 100)
  )
    ctx.addIssue({
      code: "custom",
      path: ["denominations"],
      message: "Jumlah pecahan tidak sama dengan uang di laci.",
    });
}
/** Tutup Kasir (SCRUM-52). Kas seharusnya dan selisih dihitung server. */
export const cashClosingSchema = closingValues.extend({ date: day }).superRefine(checkClosing);
/** Koreksi di hari yang sama; tanggal tidak bisa diubah. */
export const cashClosingUpdateSchema = closingValues.superRefine(checkClosing);
export const cashClosingDaySchema = z.strictObject({ date: day.optional() });
export const pageSchema = z.strictObject({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z
    .string()
    .transform((v) => v.replaceAll("\u0000", "").trim())
    .pipe(z.string().max(255))
    .optional(),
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
    member: z
      .enum(["true", "false"])
      .transform((v) => v === "true")
      .optional(),
    membership: z.enum(["active", "expiring", "expired", "none"]).optional(),
  })
  .refine((v) => !v.birthdayDay || !!v.birthdayMonth, "Pilih bulan ulang tahun.");
export const membershipRenewSchema = z.strictObject({
  currentUntil: day.describe("Tanggal berakhir yang terlihat di layar; beda dengan data = 409"),
});
export const membershipSettingsSchema = z.strictObject({
  periodMonths: z
    .number("Isi lama masa member.")
    .int("Lama masa member harus bilangan bulat.")
    .min(1, "Lama masa member minimal 1 bulan.")
    .max(36, "Lama masa member maksimal 36 bulan."),
});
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
  appliesToAll: z
    .boolean()
    .describe(
      "false: voucher hanya berlaku untuk treatmentIds/packageIds. true: berlaku untuk semua menu, kecuali yang tercantum di treatmentIds/packageIds.",
    ),
  treatmentIds: z.array(idSchema).max(100).default([]),
  packageIds: z.array(idSchema).max(100).default([]),
});
export const issueVoucherSchema = z.strictObject({ customerId: idSchema, templateId: idSchema });
