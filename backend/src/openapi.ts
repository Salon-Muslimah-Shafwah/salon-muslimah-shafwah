import { z } from "zod";
import * as v from "./lib/validation.js";
import { WHATSAPP_KINDS, WHATSAPP_STATUSES } from "./lib/whatsapp-messages.js";

const id = v.idSchema;
const date = z.iso.datetime({ offset: true });
const nullableText = z.string().nullable();
const category = z.object({ id, title: z.string(), subTitle: nullableText, notes: nullableText });
const treatment = z.object({
  id,
  title: z.string(),
  active: z.boolean(),
  categoryId: id.nullable(),
  priceType: nullableText,
  prices: z.array(z.number()).nullable(),
  priceLabels: z.array(z.string()).nullable(),
  staffCommissionType: nullableText,
  staffCommissionValue: z.number().nullable(),
});
const customer = z.object({
  id,
  name: z.string(),
  address: z.string(),
  phoneNumber: z.string(),
  birthDate: z.iso.date().nullable(),
  memberSince: z.iso
    .date()
    .nullable()
    .describe("Tanggal mulai member (WIB); null = pelanggan biasa"),
  memberUntil: z.iso
    .date()
    .nullable()
    .describe(
      "Hari terakhir masih member (inklusif, WIB). Sehari setelahnya keanggotaan berakhir otomatis; 14 hari terakhir = segera berakhir",
    ),
  birthDateChangedAt: date
    .nullable()
    .describe("Terakhir tanggal lahir diisi/diubah; dikunci 365 hari kecuali hari yang sama"),
  lastVisitDate: date,
  totalVisitCount: z.number().int(),
  visitCount: z.number().int(),
});
const savedCustomer = customer.extend({
  grantedVoucher: z
    .object({})
    .passthrough()
    .nullable()
    .describe("Voucher ulang tahun yang langsung terbit karena permintaan ini, atau null"),
});
const staff = z.object({
  id,
  name: z.string(),
  active: z.boolean().nullable(),
  phoneNumber: nullableText,
  role: nullableText,
});
const admin = z.object({
  id,
  name: z.string(),
  username: z.string(),
  phoneNumber: nullableText,
  isOwner: z.boolean(),
});
const managedAdmin = admin.extend({ active: z.boolean() });
const sale = z.object({
  id,
  actualPrice: z.number(),
  date,
  notes: nullableText,
  paymentMethod: z.enum(["CASH", "TRANSFER", "QRIS"]),
  customerId: id,
  employeeId: id,
  voucherDiscountAmount: z.number(),
  items: z.array(
    z.object({
      id,
      transactionId: id,
      price: z.number(),
      treatmentType: nullableText,
      treatmentId: id.nullable(),
      treatmentPackageId: id.nullable(),
      employeeId: id,
      commissionPercent: z.number().nullable(),
    }),
  ),
});
const whatsappMessage = z.object({
  id,
  kind: z.enum(WHATSAPP_KINDS),
  status: z
    .enum(WHATSAPP_STATUSES)
    .describe("PENDING/SENDING = di antrean, SKIPPED = sengaja tidak dikirim (lihat reason)"),
  reason: nullableText,
  at: date.describe("Waktu selesai, atau waktu masuk antrean bila belum selesai"),
});
const whatsappStatus = z.object({
  enabled: z.boolean().describe("false = gateway tidak diatur di server; field lain tidak dikirim"),
  mode: z
    .enum(["test", "live"])
    .optional()
    .describe("test = hanya mengirim ke WHATSAPP_TEST_NUMBERS"),
  testNumberCount: z.number().int().optional(),
  state: z
    .enum(["UNREACHABLE", "DISCONNECTED", "STARTING", "SCAN", "PASSKEY", "CONNECTED", "FAILED"])
    .optional(),
  phone: nullableText.optional().describe("Nomor yang sedang login"),
  name: nullableText.optional(),
  restriction: z
    .object({ until: date.nullable() })
    .nullable()
    .optional()
    .describe("Terisi bila WhatsApp membatasi nomor ini; antrean berhenti"),
  settings: v.whatsappSettingsSchema.optional(),
  counts: z
    .object({
      pending: z.number().int(),
      sentToday: z.number().int(),
      failedToday: z.number().int(),
    })
    .optional(),
});
const appointment = z.object({
  id,
  code: z.string().describe("RSV-0001, dibentuk dari id"),
  customerName: z.string(),
  phoneNumber: z.string().describe("Format 08…"),
  customerId: id.nullable().describe("Member dengan nomor yang sama, bila tepat satu"),
  customer: z.object({ id, name: z.string() }).nullable(),
  date: z.iso.date(),
  time: z.string().describe("HH:MM jam dinding WIB"),
  staffId: id.nullable().describe("null = stylist bebas"),
  staff: z.object({ id, name: z.string() }).nullable(),
  notes: nullableText,
  source: z.enum(["FORM", "CHATBOT", "WHATSAPP", "GOOGLE_MAPS", "PHONE"]),
  status: z.enum(["NEW", "CONFIRMED", "DONE", "CANCELLED"]),
  cancelReason: nullableText,
  customerConfirmation: z
    .enum(["PENDING", "CONFIRMED"])
    .nullable()
    .describe("Konfirmasi pelanggan lewat tautan WhatsApp; null = tidak perlu"),
  transactionId: id.nullable(),
  transaction: z.object({ id, date, actualPrice: z.number() }).nullable(),
  createdAt: date,
  whatsappText: z
    .string()
    .describe("Teks untuk tombol WhatsApp manual, sama dengan yang dikirim otomatis"),
  whatsapp: whatsappMessage.nullable().describe("Pesan otomatis terakhir, atau null"),
  items: z.array(
    z.object({
      treatmentType: z.enum(["SINGLE", "PACKAGE"]),
      refId: id,
      title: z.string(),
      priceType: nullableText,
      prices: z.array(z.number()).nullable(),
      active: z.boolean(),
    }),
  ),
});
const methodTotals = z.object({ count: z.number().int(), total: z.number() });
const cashClosing = z.object({
  id,
  date: z.iso.date(),
  openingCash: z.number().describe("Modal awal"),
  openingCashSource: z.enum(["AUTO", "MANUAL"]).describe("AUTO = dari tutup kasir terakhir"),
  cashSales: z.number().describe("Penjualan tunai saat ditutup (setelah voucher)"),
  cashOut: z.number().describe("Kas keluar dari laci"),
  cashOutNote: nullableText,
  expectedCash: z.number().describe("openingCash + cashSales - cashOut"),
  actualCash: z.number().describe("Uang fisik di laci"),
  difference: z.number().describe("actualCash - expectedCash"),
  status: z.enum(["MATCH", "SURPLUS", "DEFICIT"]),
  notes: nullableText,
  sales: z.object({ CASH: methodTotals, QRIS: methodTotals, TRANSFER: methodTotals }),
  qrisChecked: z.boolean(),
  transferChecked: z.boolean(),
  denominations: z
    .object({ counts: z.record(z.string(), z.number().int()), coins: z.number() })
    .nullable(),
  cashierName: nullableText,
  createdAt: date,
  updatedAt: date,
});
const paged = (row: z.ZodType) =>
  z.object({
    data: z.array(row),
    total: z.number().int(),
    page: z.number().int(),
    limit: z.number().int(),
  });
const inputs = {
  LoginInput: v.loginSchema,
  AdminInput: v.accountUpdateSchema,
  AdminCreateInput: v.adminCreateSchema,
  AdminUpdateInput: v.adminUpdateSchema,
  CustomerInput: v.customerCreateSchema,
  CustomerPatch: v.customerSchema.partial(),
  MembershipRenewInput: v.membershipRenewSchema,
  MembershipSettingsInput: v.membershipSettingsSchema,
  CategoryInput: v.categorySchema,
  TreatmentInput: v.treatmentSchema,
  PackageInput: v.packageSchema,
  StaffInput: v.staffSchema,
  SaleInput: v.saleSchema,
  FinanceCategoryInput: v.financeCategorySchema,
  ExpenseInput: v.expenseSchema,
  BudgetInput: v.budgetSchema,
  RecurringInput: v.recurringSchema,
  ReconciliationInput: v.reconciliationSchema,
  PayrollInput: v.payrollSchema,
  PayrollSettingInput: v.payrollSettingSchema,
  PayrollAdjustmentInput: v.payrollAdjustmentSchema,
  PayrollPaymentInput: v.payrollPaymentSchema,
  VoucherTemplateInput: v.voucherTemplateSchema,
  IssueVoucherInput: v.issueVoucherSchema,
  PublicAppointmentInput: v.publicAppointmentSchema,
  PublicChatInput: v.publicChatSchema,
  StaffAppointmentInput: v.staffAppointmentSchema,
  AppointmentStatusInput: v.appointmentStatusSchema,
  AppointmentScheduleInput: v.appointmentScheduleSchema,
  WhatsappSettingsInput: v.whatsappSettingsSchema,
  WhatsappTestInput: v.whatsappTestSchema,
  AppointmentSettingsInput: v.appointmentSettingsSchema,
  AppointmentClosureInput: v.appointmentClosureSchema,
  CashClosingInput: v.cashClosingSchema,
  CashClosingUpdate: v.cashClosingUpdateSchema,
};
const outputs = {
  Error: z.object({ message: z.string() }),
  Admin: admin,
  ManagedAdmin: managedAdmin,
  Category: category,
  Treatment: treatment,
  Customer: customer,
  SavedCustomer: savedCustomer,
  Staff: staff,
  Sale: sale,
  CustomerPage: paged(customer),
  SalePage: paged(sale),
  Appointment: appointment,
  WhatsappMessage: whatsappMessage,
  WhatsappStatus: whatsappStatus,
  CashClosing: cashClosing,
};
const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const array = (name: string) => ({ type: "array", items: ref(name) });
const json = (schema: object) => ({ "application/json": { schema } });
const object = { type: "object", additionalProperties: true };
const pathId = {
  in: "path",
  name: "id",
  required: true,
  schema: { type: "string", pattern: "^[1-9][0-9]{0,18}$" },
};
const page = ["page", "limit"].map((name) => ({
  in: "query",
  name,
  schema: {
    type: "integer",
    minimum: 1,
    ...(name === "limit" ? { maximum: 100, default: 20 } : { default: 1 }),
  },
}));
const period = ["from", "to"].map((name) => ({
  in: "query",
  name,
  schema: { type: "string", format: "date" },
}));
const search = { in: "query", name: "q", schema: { type: "string", maxLength: 255 } };
type Options = {
  input?: keyof typeof inputs;
  public?: boolean;
  parameters?: object[];
  description?: string;
};
function op(summary: string, output: object = object, options: Options = {}) {
  return {
    summary,
    description: options.description,
    ...(options.public ? { security: [] } : {}),
    ...(options.parameters ? { parameters: options.parameters } : {}),
    ...(options.input
      ? { requestBody: { required: true, content: json(ref(options.input)) } }
      : {}),
    responses: {
      "200": { description: "Berhasil", content: json(output) },
      ...Object.fromEntries(
        [400, 401, 403, 404, 409, 413, 415, 422, 429, 500].map((status) => [
          String(status),
          {
            description: status === 401 ? "Sesi admin diperlukan" : "Permintaan gagal",
            content: json(ref("Error")),
          },
        ]),
      ),
    },
  };
}
const fullUpdate =
  "Kirim payload lengkap seperti saat membuat data, termasuk nilai opsional yang ingin dipertahankan. Nilai default juga diterapkan pada pembaruan.";
export const openapi = {
  openapi: "3.1.0",
  info: {
    title: "Shafwah POS API",
    version: "2.0.0",
    description:
      "Skema shafwah_be sesuai kamus data PDF, dengan employee diganti tabel admin (akun login). Login username/password bcrypt; tidak ada registrasi akun publik. Akun Owner (pertama) menambah akun lain lewat /admins; akun lain memakai semua fitur kecuali Kelola akun. Staf dan pelanggan tidak dapat login. ID bigint dikirim sebagai string; uang berupa angka Rupiah hingga dua desimal. Timestamp operasional disimpan sebagai waktu lokal WIB tanpa zona di PostgreSQL, dikirim dengan +07:00; tanggal kalender YYYY-MM-DD. Mutasi wajib JSON maksimal 20.000 byte dan Origin yang diizinkan. API reservasi lama (Reservation), produk, poin, tier dan refund sudah dilepas karena tidak ada pada skema PDF; reservasi janji temu v2 memakai tabel appointment (/appointments dan /public/appointments). Laporan historis hanya mendukung agregasi tanggal, bukan jam/retensi/keranjang.",
  },
  servers: [{ url: "/" }],
  security: [{ cookieAuth: [] }],
  components: {
    securitySchemes: {
      cookieAuth: {
        type: "apiKey",
        in: "cookie",
        name: "shafwah.pos-session",
        description: "Cookie HttpOnly dari login, berlaku 8 jam.",
      },
    },
    schemas: Object.fromEntries(
      [...Object.entries(inputs), ...Object.entries(outputs)].map(([name, schema]) => [
        name,
        z.toJSONSchema(schema, { io: "input" }),
      ]),
    ),
  },
  paths: {
    "/healthz": { get: op("Periksa proses backend", object, { public: true }) },
    "/readyz": {
      get: {
        ...op("Periksa PostgreSQL", object, { public: true }),
        responses: {
          "200": { description: "Tersedia", content: json(object) },
          "503": { description: "Database belum tersedia", content: json(ref("Error")) },
        },
      },
    },
    "/api/v1/auth/login": {
      post: op("Login akun admin", object, { input: "LoginInput", public: true }),
    },
    "/api/v1/auth/logout": { post: op("Cabut sesi", object, { public: true }) },
    "/api/v1/auth/session": { get: op("Baca sesi admin", object, { public: true }) },
    "/api/v1/me": {
      get: op("Profil admin tanpa password", ref("Admin")),
      patch: op("Ubah admin; perubahan password mencabut seluruh sesi", ref("Admin"), {
        input: "AdminInput",
        description:
          "currentPassword wajib bila username atau password diubah. Salah: 422, sesi tetap berlaku. Maksimal 10 percobaan per 15 menit.",
      }),
    },
    "/api/v1/admins": {
      get: op("Daftar akun login (khusus Owner)", array("ManagedAdmin")),
      post: op("Tambah akun login (khusus Owner)", ref("ManagedAdmin"), {
        input: "AdminCreateInput",
        description:
          "Akun baru memakai semua fitur kecuali Kelola akun. Username kembar: 409. Akun bukan Owner: 403.",
      }),
    },
    "/api/v1/admins/{id}": {
      patch: op(
        "Ubah, reset kata sandi, atau nonaktifkan akun (khusus Owner)",
        ref("ManagedAdmin"),
        {
          input: "AdminUpdateInput",
          parameters: [pathId],
          description:
            "Reset kata sandi atau menonaktifkan akun mencabut semua sesinya. Owner tidak dapat menonaktifkan akunnya sendiri. Akun tidak dihapus karena dirujuk audit.",
        },
      ),
    },
    "/api/v1/categories": {
      get: op("Kategori treatment", array("Category"), { public: true }),
      post: op("Tambah kategori", ref("Category"), { input: "CategoryInput" }),
    },
    "/api/v1/categories/{id}": {
      patch: op("Ubah kategori", ref("Category"), {
        input: "CategoryInput",
        parameters: [pathId],
        description: fullUpdate,
      }),
    },
    "/api/v1/services": {
      get: op("Treatment aktif", array("Treatment"), {
        parameters: [{ in: "query", name: "categoryId", schema: { type: "string" } }],
      }),
      post: op("Tambah treatment", object, {
        input: "TreatmentInput",
        description:
          "prices diterima sebagai array dan disimpan sebagai string JSON sesuai PDF. Fixed: satu harga; Option: pilihan harga; Range: minimum dan maksimum.",
      }),
    },
    "/api/v1/services/{id}": {
      patch: op("Ubah treatment", object, {
        input: "TreatmentInput",
        parameters: [pathId],
        description: fullUpdate,
      }),
    },
    "/api/v1/catalog": { get: op("Seluruh treatment, kategori dan paket") },
    "/api/v1/packages": {
      get: op("Daftar paket", { type: "array", items: object }),
      post: op("Tambah paket", object, { input: "PackageInput" }),
    },
    "/api/v1/packages/{id}": {
      patch: op("Ubah paket dan komposisi", object, {
        input: "PackageInput",
        parameters: [pathId],
        description: fullUpdate,
      }),
    },
    "/api/v1/customers": {
      get: op("Cari pelanggan dan ulang tahun", ref("CustomerPage"), {
        parameters: [
          ...page,
          search,
          ...["birthdayMonth", "birthdayDay"].map((name) => ({
            in: "query",
            name,
            schema: { type: "integer" },
          })),
          {
            in: "query",
            name: "member",
            schema: { type: "string", enum: ["true", "false"] },
            description:
              "true = member yang masih berlaku hari ini, false = pelanggan biasa atau member yang sudah berakhir",
          },
          {
            in: "query",
            name: "membership",
            schema: { type: "string", enum: ["active", "expiring", "expired", "none"] },
            description:
              "Status keanggotaan hari ini (WIB): active = masih berlaku (termasuk segera berakhir), expiring = berakhir dalam 14 hari, expired = sudah berakhir, none = belum pernah/diakhiri",
          },
        ],
      }),
      post: op("Tambah pelanggan tanpa akun login", ref("SavedCustomer"), {
        input: "CustomerInput",
        description:
          "`member: true` menandai member mulai hari ini selama masa member di pengaturan. Bila tanggal lahir diisi dan ultah tahun ini sudah lewat, voucher ulang tahun langsung terbit (`grantedVoucher`).",
      }),
    },
    "/api/v1/customers/segments": {
      get: op("Segmen RFM per member", object, {
        parameters: [period[1]],
        description:
          "Segmen RFM SCRUM-24 (Champions, Loyal, Potensial, At Risk, Tidak Aktif) untuk member yang berkunjung dalam 180 hari sebelum `to` (default hari ini WIB). Kunjungan = tanggal unik; belanja = harga item tanpa kategori buku lama; Pelanggan Umum dikecualikan. Skor R/F/M relatif terhadap member lain. Sama dengan perhitungan wawasan INS-10/13/14. `members` urut segmen lalu belanja terbesar.",
      }),
    },
    "/api/v1/customers/{id}": {
      get: op("Profil pelanggan", ref("Customer"), { parameters: [pathId] }),
      patch: op("Ubah profil pelanggan", ref("SavedCustomer"), {
        input: "CustomerPatch",
        parameters: [pathId],
        description:
          "Tanggal lahir yang sudah terisi hanya bisa diubah/dihapus setahun sekali (koreksi di hari yang sama boleh); selain itu 409. Mengisi dari kosong selalu boleh, dan untuk member yang ultah tahun ini sudah lewat langsung menerbitkan voucher ulang tahun (`grantedVoucher`).",
      }),
    },
    "/api/v1/customers/{id}/membership": {
      post: op("Jadikan member mulai hari ini", ref("SavedCustomer"), {
        parameters: [pathId],
        description:
          "Kirim body `{}`. Masa berlaku = `periodMonths` di pengaturan (memberUntil = hari ini + periode − 1 hari). Juga untuk memulai lagi keanggotaan yang sudah berakhir (memberSince ikut di-reset). 409 bila masih member aktif (pakai /renew), 422 untuk Pelanggan Umum. Bila tanggal lahir terisi dan ultah tahun ini sudah lewat, voucher ulang tahun langsung terbit.",
      }),
      delete: op("Akhiri keanggotaan sekarang", ref("Customer"), {
        parameters: [pathId],
        description:
          "Kirim body `{}`. memberSince dan memberUntil dikosongkan (untuk koreksi). Voucher yang sudah terbit tidak dicabut. 409 bila bukan member.",
      }),
    },
    "/api/v1/customers/{id}/membership/renew": {
      post: op("Perpanjang member yang masih aktif", ref("Customer"), {
        input: "MembershipRenewInput",
        parameters: [pathId],
        description:
          "Disambung dari memberUntil: masa baru = hari setelah memberUntil + periodMonths − 1 hari; memberSince tetap. `currentUntil` harus sama dengan memberUntil saat ini (409 bila sudah berubah, mencegah perpanjangan ganda). 409 bila keanggotaan sudah berakhir atau belum ada (pakai POST /membership).",
      }),
    },
    "/api/v1/membership/settings": {
      get: op("Pengaturan keanggotaan", object, {
        description:
          "`periodMonths` = lama masa member untuk pendaftaran dan perpanjangan berikutnya.",
      }),
      patch: op("Ubah pengaturan keanggotaan", object, {
        input: "MembershipSettingsInput",
        description:
          "periodMonths 1–36. Hanya berlaku untuk pendaftaran/perpanjangan berikutnya; memberUntil yang sudah ada tidak berubah.",
      }),
    },
    "/api/v1/customers/{id}/birthday-voucher": {
      get: op("Status voucher ulang tahun member", object, {
        parameters: [pathId],
        description:
          "`eligible` bila member berada di masa voucher (hari ultah s.d. +validityDays−1; tanpa tanggal lahir: ulang tahun keanggotaan mulai tahun kedua) dan voucher siklus itu belum terbit. `reason`: general | not-member | member-expired | no-template | inactive-template | no-window. `member` = keanggotaan masih berlaku hari ini; `membership` = { state: none|active|expiring|expired, daysLeft }. `voucher` = voucher aktif, atau voucher tahun ini. `next` = awal masa berikutnya. `birthDateLockedUntil` = kapan tanggal lahir boleh diubah lagi.",
      }),
      post: op("Terbitkan voucher ulang tahun di masa voucher", object, {
        parameters: [pathId],
        description:
          "Kirim body `{}`. Maksimal satu per siklus tahunan; berlaku sampai akhir masa voucher. 409 di luar masa/sudah terbit/template nonaktif, 422 untuk Pelanggan Umum.",
      }),
    },
    "/api/v1/customers/{id}/treatments": {
      get: op("Riwayat pekerjaan treatment/paket", object, {
        parameters: [pathId, ...page, ...period],
      }),
    },
    "/api/v1/customers/{id}/vouchers": {
      get: op(
        "Voucher pelanggan; status kedaluwarsa diperbarui",
        { type: "array", items: object },
        { parameters: [pathId] },
      ),
    },
    "/api/v1/sales": {
      get: op("Transaksi kasir", ref("SalePage"), { parameters: [...page, ...period] }),
      post: op("Catat transaksi secara atomik", ref("Sale"), {
        input: "SaleInput",
        description:
          "employeeId header/item merujuk staff.id, bukan admin. Harga divalidasi dari katalog. Satu item = satu pekerjaan, tanpa quantity. requestKey UUID wajib untuk retry; payload berbeda dengan key sama ditolak. Voucher dikunci dan dipakai sekali. TRANSFER/QRIS memerlukan verified:true. visitCount dan totalVisitCount bertambah sekali per transaksi. appointmentId opsional: reservasi NEW/CONFIRMED dikunci lalu ditandai DONE dengan transactionId; reservasi yang sudah selesai/dibatalkan ditolak 409.",
      }),
    },
    "/api/v1/sales/{id}": { get: op("Detail transaksi", ref("Sale"), { parameters: [pathId] }) },
    "/api/v1/public/appointment-options": {
      get: op("Pilihan formulir reservasi publik", object, {
        public: true,
        description:
          "Kategori yang punya menu aktif, menu aktif (tanpa tarif komisi), paket aktif beserta isi, stylist aktif (id dan nama saja), slot jam, `today`/`now` (WIB) dan `lastDate` (hari ini + 30).",
      }),
    },
    "/api/v1/public/appointment-availability": {
      get: op("Jadwal kosong reservasi dalam sebulan", object, {
        public: true,
        parameters: [
          {
            in: "query",
            name: "month",
            required: true,
            schema: { type: "string", pattern: "^\\d{4}-(0[1-9]|1[0-2])$" },
          },
        ],
        description:
          "`days`: tanggal yang bisa dipesan di bulan itu (hari ini sampai `lastDate`), masing-masing `state` (OPEN, ALMOST = sisa tempat seperempat atau kurang, FULL, CLOSED, PASSED) dan `slots` { time, state (OPEN, LAST = sisa satu, FULL, CLOSED, SOON = kurang dari 1 jam lagi, PASSED), busyStaff (id stylist yang sudah ada janji) }. Jumat mulai 10:00. Jumlah booking, kuota, nama pelanggan dan alasan tutup tidak dikirim.",
      }),
    },
    "/api/v1/public/appointments": {
      post: op("Kirim reservasi dari formulir publik/chatbot", object, {
        input: "PublicAppointmentInput",
        public: true,
        description:
          "Tanpa login; tetap wajib JSON dan Origin yang diizinkan. Status NEW sampai kasir mengonfirmasi. Rate limit 10 kiriman per IP per 15 menit (429). Tanggal hari ini sampai +30 hari, jam salah satu slot, paling lambat 1 jam sebelumnya (selain itu 409). Maksimal 3 reservasi aktif per nomor; tanggal+jam yang sama dari nomor yang sama ditolak (409). Jam yang penuh, ditutup, atau stylist yang sudah ada janji di jam itu juga ditolak (409). Respons hanya ringkasan: kode RSV, nama, tanggal, jam, status, nama stylist, judul layanan, dan `confirmByWhatsapp` (true bila tautan konfirmasi dikirim ke WhatsApp pelanggan).",
      }),
    },
    "/api/v1/public/appointment-confirmations/{token}": {
      get: op("Ringkasan reservasi di tautan konfirmasi", object, {
        public: true,
        parameters: [{ in: "path", name: "token", required: true, schema: { type: "string" } }],
        description:
          "Token acak dari pesan WhatsApp. Respons `{ code, firstName, date, time, status, staff, items, confirmed }`, tanpa nomor HP. Tidak mengubah apa pun. 404 bila token tidak dikenal. Rate limit 60 per IP per 15 menit.",
      }),
      post: op("Pelanggan mengonfirmasi reservasinya", object, {
        public: true,
        parameters: [{ in: "path", name: "token", required: true, schema: { type: "string" } }],
        description:
          "Badan `{}`. Aman diulang; 409 bila reservasinya sudah dibatalkan. Respons sama dengan GET.",
      }),
    },
    "/api/v1/public/chat": {
      get: op("Status chatbot publik", object, {
        public: true,
        description:
          "`{ enabled }`: true bila `CHATBOT_URL` dan `CHATBOT_TOKEN` diatur di server. Widget chat disembunyikan bila false.",
      }),
      post: op("Tanya chatbot salon", object, {
        input: "PublicChatInput",
        public: true,
        description:
          "Tanpa login; tetap wajib JSON dan Origin yang diizinkan. Pesan diteruskan ke `POST {CHATBOT_URL}/api/chat` (repo chatbot-salon) dengan Bearer `CHATBOT_TOKEN` dan `session_id`. Kirim `sessionId` (UUID) yang sama selama satu percakapan; bila kosong server membuat ID per pesan. Batas waktu `CHATBOT_TIMEOUT_MS` (default 20 detik). Respons `{ answer, reservation }`; `reservation` true bila chatbot menawarkan form reservasi atau pengguna memintanya, dan klien mengarahkannya ke formulir `/janji-temu`. 503 bila chatbot belum diatur, 502 bila chatbot gagal/timeout. Rate limit 30 pesan per IP per 15 menit (429).",
      }),
    },
    "/api/v1/chat": {
      post: op("Tanya chatbot salon sebagai kasir", object, {
        input: "PublicChatInput",
        description:
          "Chatbot dan respons sama dengan `POST /public/chat`, untuk panel Tanya di aplikasi. Rate limit 60 pesan per akun per 15 menit (429), terpisah dari kuota publik. Status aktif dibaca dari `GET /public/chat`.",
      }),
    },
    "/api/v1/appointments": {
      get: op("Reservasi satu tanggal", object, {
        parameters: [{ in: "query", name: "date", schema: { type: "string", format: "date" } }],
        description:
          "Default hari ini (WIB). `appointments` (Appointment[], urut jam), `counts` per status, `perStaff` (tanpa yang dibatalkan; staffId null = bebas), `capacity` + `hours` ({ time, bookable (jam booking biasa), used, closure } per jam), `closure` (tutup seharian atau null) dan `pendingNew` (jumlah reservasi NEW hari ini ke depan + tanggal terdekat).",
      }),
      post: op("Catat reservasi dari WhatsApp/Google Maps/telepon", ref("Appointment"), {
        input: "StaffAppointmentInput",
        description:
          "Langsung CONFIRMED. Tanggal hari ini sampai +90 hari, jam kelipatan 15 menit. `customerId` opsional: member yang dipilih kasir (422 bila tidak ada); tanpa itu reservasi ditautkan otomatis bila tepat satu pelanggan memakai nomor yang sama. Kuota dan penutupan tidak membatasi kasir.",
      }),
    },
    "/api/v1/appointments/calendar": {
      get: op("Kalender reservasi satu bulan", object, {
        parameters: [
          {
            in: "query",
            name: "month",
            required: true,
            schema: { type: "string", pattern: "^\\d{4}-(0[1-9]|1[0-2])$" },
          },
        ],
        description:
          "`days`: { date, total (tanpa dibatalkan), newCount, appointments: { id, time, customerName, status } }, `closures`: { id, date, time (null = seharian), reason } dan `capacity` per jam.",
      }),
    },
    "/api/v1/appointments/availability": {
      get: op("Jadwal kosong untuk kasir", object, {
        parameters: [
          {
            in: "query",
            name: "month",
            required: true,
            schema: { type: "string", pattern: "^\\d{4}-(0[1-9]|1[0-2])$" },
          },
        ],
        description:
          "Bentuknya sama dengan `/public/appointment-availability`, ditambah `capacity` dan `used` per jam, sampai +90 hari. Batas 1 jam tidak berlaku, jadi tidak ada SOON.",
      }),
    },
    "/api/v1/appointments/settings": {
      get: op("Kuota per jam dan penutupan mulai hari ini", object, {
        description:
          "`slotCapacity` dan `closures`: { id, date, time (null = seharian), reason, booked (reservasi NEW/CONFIRMED yang terkena) }.",
      }),
      patch: op("Ubah kuota booking per jam", object, {
        input: "AppointmentSettingsInput",
        description: "1–20. Berlaku untuk booking berikutnya; booking yang ada tidak berubah.",
      }),
    },
    "/api/v1/appointments/closures": {
      post: op("Tutup satu tanggal atau satu jam", object, {
        input: "AppointmentClosureInput",
        description:
          "`time` null = seharian dan menggantikan penutupan per jam di tanggal itu. Hari ini sampai +365 hari; 409 bila sudah ditutup. Booking yang sudah ada tidak dibatalkan. Respons sama dengan GET settings.",
      }),
    },
    "/api/v1/appointments/closures/{id}": {
      delete: op("Buka lagi tanggal atau jam yang ditutup", object, { parameters: [pathId] }),
    },
    "/api/v1/appointments/{id}": {
      get: op("Detail reservasi (isian otomatis Kasir)", ref("Appointment"), {
        parameters: [pathId],
      }),
      patch: op("Ubah jadwal reservasi", ref("Appointment"), {
        input: "AppointmentScheduleInput",
        parameters: [pathId],
        description:
          "Pindah tanggal, jam atau stylist tanpa membatalkan; status dan layanan tetap. Hanya NEW/CONFIRMED (selain itu 409). Tanggal hari ini sampai +90 hari, jam kelipatan 15 menit. `notify` (default true) mengabari pelanggan lewat WhatsApp otomatis bila aktif.",
      }),
    },
    "/api/v1/appointments/{id}/status": {
      patch: op("Konfirmasi atau batalkan reservasi", ref("Appointment"), {
        input: "AppointmentStatusInput",
        parameters: [pathId],
        description:
          "NEW → CONFIRMED, NEW/CONFIRMED → CANCELLED (alasan wajib). Mengirim status yang sama tidak mengubah apa pun. `notify` (default true) mengabari pelanggan lewat WhatsApp otomatis bila aktif. DONE hanya lewat POST /sales dengan appointmentId.",
      }),
    },
    "/api/v1/appointments/{id}/customer-confirmation": {
      post: op("Tandai pelanggan sudah konfirmasi", ref("Appointment"), {
        parameters: [pathId],
        description:
          "Untuk pelanggan yang memastikan lewat chat atau telepon. Badan `{}`. 409 bila sudah selesai atau dibatalkan.",
      }),
    },
    "/api/v1/whatsapp": {
      get: op("Status WhatsApp otomatis", ref("WhatsappStatus"), {
        description: "Sambungan gateway, pengaturan jenis pesan, dan jumlah pesan hari ini.",
      }),
    },
    "/api/v1/whatsapp/qr": {
      get: op("QR untuk menghubungkan nomor", object, {
        description:
          "`image` = data URL PNG, atau null bila gateway tidak sedang menunggu scan. QR berganti berkala, jadi minta ulang selama state SCAN.",
      }),
    },
    "/api/v1/whatsapp/connect": {
      post: op("Nyalakan sesi sampai QR siap", ref("WhatsappStatus")),
    },
    "/api/v1/whatsapp/disconnect": {
      post: op("Keluarkan nomor yang sedang login", ref("WhatsappStatus"), {
        description:
          "Dipakai untuk Ganti Nomor: panggil ini, lalu connect dan scan dengan nomor baru.",
      }),
    },
    "/api/v1/whatsapp/settings": {
      patch: op("Ubah jenis pesan dan jam pengingat", ref("WhatsappStatus"), {
        input: "WhatsappSettingsInput",
      }),
    },
    "/api/v1/whatsapp/test": {
      post: op("Kirim pesan uji", ref("WhatsappMessage"), {
        input: "WhatsappTestInput",
        description: "Masuk antrean. Di mode test hanya menerima nomor uji (selain itu 422).",
      }),
    },
    "/api/v1/whatsapp/messages": {
      get: op("Riwayat pesan WhatsApp", object, {
        parameters: [
          ...page,
          {
            in: "query",
            name: "status",
            schema: { type: "string", enum: ["PENDING", "SENT", "FAILED", "SKIPPED"] },
          },
        ],
        description:
          "Terbaru dulu: `data` (WhatsappMessage + phoneNumber, body, customerName, visitDate, visitTime), `total`, `page`, `limit`.",
      }),
    },
    "/api/v1/whatsapp/messages/{id}/retry": {
      post: op("Kirim ulang pesan yang gagal atau dilewati", ref("WhatsappMessage"), {
        parameters: [pathId],
        description:
          "409 bila sudah terkirim, masih di antrean, atau isinya tidak cocok lagi dengan reservasinya.",
      }),
    },
    "/api/v1/cash-closings": {
      get: op("Ringkasan tutup kasir satu tanggal", object, {
        parameters: [{ in: "query", name: "date", schema: { type: "string", format: "date" } }],
        description:
          "Default hari ini (WIB); tanggal mendatang ditolak. `sales` per metode (CASH/QRIS/TRANSFER: count, total setelah voucher) + `transactionCount`/`total`, `closing` (CashClosing atau null), `canCorrect`, `lateSales` (transaksi setelah ditutup: count, cash), `lastOpening` (modal awal tutup kasir terakhir sebelum tanggal ini: amount, date), `firstDate` (batas 30 hari ke belakang) dan `history` 7 hari (date, transactionCount, total, cashSales, closing).",
      }),
      post: op("Tutup kasir", ref("CashClosing"), {
        input: "CashClosingInput",
        description:
          "Satu kali per tanggal (409 bila sudah ditutup); tanggal hari ini sampai 30 hari ke belakang. Server mengambil penjualan hari itu dan menghitung expectedCash = modal awal + penjualan tunai - kas keluar, difference dan status. openingCashMode AUTO memakai modal awal tutup kasir terakhir (422 bila belum ada); MANUAL wajib openingCash. Kas keluar > 0 wajib keterangan; selisih ≠ 0 wajib notes; jumlah denominations harus sama dengan actualCash.",
      }),
    },
    "/api/v1/cash-closings/{id}": {
      patch: op("Koreksi tutup kasir", ref("CashClosing"), {
        input: "CashClosingUpdate",
        parameters: [pathId],
        description:
          "Hanya di hari yang sama saat kasir ditutup (WIB), lalu 409. Penjualan diambil ulang sehingga transaksi setelah tutup ikut terhitung. Aturan isian sama dengan POST.",
      }),
    },
    "/api/v1/staff": {
      get: op("Staf tanpa akun login", array("Staff")),
      post: op("Tambah staf", ref("Staff"), { input: "StaffInput" }),
    },
    "/api/v1/staff/{id}": {
      patch: op("Ubah staf", ref("Staff"), {
        input: "StaffInput",
        parameters: [pathId],
        description: fullUpdate,
      }),
    },
    "/api/v1/finance": {
      get: op("Kategori, pengeluaran, recurring, anggaran dan rekonsiliasi", object, {
        description: "Pengeluaran, anggaran, dan rekonsiliasi menampilkan 100 catatan terbaru.",
      }),
    },
    "/api/v1/finance/categories": {
      post: op("Tambah kategori keuangan", object, { input: "FinanceCategoryInput" }),
    },
    "/api/v1/finance/categories/{id}": {
      patch: op("Ubah kategori keuangan", object, {
        input: "FinanceCategoryInput",
        parameters: [pathId],
        description: fullUpdate,
      }),
    },
    "/api/v1/finance/expenses": {
      post: op("Catat pengeluaran", object, { input: "ExpenseInput" }),
    },
    "/api/v1/finance/budgets": {
      post: op("Tambah anggaran bulanan", object, { input: "BudgetInput" }),
    },
    "/api/v1/finance/budgets/{id}": {
      patch: op("Ubah anggaran", object, {
        input: "BudgetInput",
        parameters: [pathId],
        description: fullUpdate,
      }),
    },
    "/api/v1/finance/recurring": {
      post: op("Tambah template biaya rutin", object, {
        input: "RecurringInput",
        description: "Menyimpan jadwal; tidak membuat pembayaran otomatis.",
      }),
    },
    "/api/v1/finance/recurring/{id}": {
      patch: op("Ubah biaya rutin", object, {
        input: "RecurringInput",
        parameters: [pathId],
        description: fullUpdate,
      }),
    },
    "/api/v1/finance/reconciliations": {
      post: op("Catat rekonsiliasi kas", object, {
        input: "ReconciliationInput",
        description:
          "expectedCash diisi admin dari saldo pembukaan/pergerakan kas. Selisih dan status dihitung server.",
      }),
    },
    "/api/v1/payroll": {
      get: op("100 rekap payroll terbaru dan pengaturannya"),
      post: op("Buat rekap gaji bulanan (dihitung server)", object, {
        input: "PayrollInput",
        description:
          'Aturan SCRUM-19. Klien mengirim staf, bulan dan hari kerja (dari absen). Server mengambil pengaturan staf: dailySalary disimpan sebagai tarif harian × hari kerja, bonus target hanya bila omzet dikerjakan bulan itu ≥ targetRevenue (> 0), reward kuartal di bulan ke-3/6/9… sejak quarterlyRewardStartMonth, bonus Jumat flat bila aktif. Komisi bulan itu (aturan rekap komisi) disimpan sebagai bonus "Komisi bagi hasil". 409 bila rekap staf-bulan sudah ada, 422 bila bulan belum dimulai atau pengaturan belum ada.',
      }),
    },
    "/api/v1/payroll/preview": {
      get: op("Pratinjau gaji satu bulan per stylist", object, {
        parameters: [
          {
            in: "query",
            name: "month",
            required: true,
            schema: { type: "string", pattern: "^\\d{4}-(0[1-9]|1[0-2])$" },
          },
        ],
        description:
          "Untuk staf aktif dan staf yang bekerja/direkap bulan itu: pengaturan terbaru, item, omzet dikerjakan, komisi, item perlu review, hariBertransaksi, draf hitungan (hari kerja = hariBertransaksi) dan rekap yang sudah ada beserta total.",
      }),
    },
    "/api/v1/payroll/settings": {
      post: op("Tambah konfigurasi payroll", object, { input: "PayrollSettingInput" }),
    },
    "/api/v1/payroll/settings/{id}": {
      patch: op("Ubah konfigurasi payroll", object, {
        input: "PayrollSettingInput",
        parameters: [pathId],
        description: fullUpdate,
      }),
    },
    "/api/v1/payroll/{id}/bonuses": {
      post: op("Tambah bonus payroll belum dibayar", object, {
        input: "PayrollAdjustmentInput",
        parameters: [pathId],
      }),
    },
    "/api/v1/payroll/{id}/deductions": {
      post: op("Tambah potongan payroll belum dibayar", object, {
        input: "PayrollAdjustmentInput",
        parameters: [pathId],
      }),
    },
    "/api/v1/payroll/{id}/pay": {
      post: op("Catat pembayaran payroll dan pengeluaran sekali", object, {
        input: "PayrollPaymentInput",
        parameters: [pathId],
        description:
          "Jumlah dibayar: gaji pokok + dailySalary + bonus Jumat jika aktif + reward kuartal + targetBonusAmount + bonus insidental - potongan. Admin mengisi komponen yang telah disetujui.",
      }),
    },
    "/api/v1/voucher-templates": {
      get: op("Template voucher", { type: "array", items: object }),
      post: op("Tambah template voucher", object, { input: "VoucherTemplateInput" }),
    },
    "/api/v1/voucher-templates/{id}": {
      patch: op("Ubah template tanpa mengubah snapshot voucher terbit", object, {
        input: "VoucherTemplateInput",
        parameters: [pathId],
        description: fullUpdate,
      }),
    },
    "/api/v1/vouchers": {
      post: op("Terbitkan voucher pelanggan dengan snapshot aturan", object, {
        input: "IssueVoucherInput",
      }),
    },
    "/api/v1/audit": {
      get: op("100 catatan transaksi/payroll terbaru", { type: "array", items: object }),
    },
    "/api/v1/reports": {
      get: op("Agregasi dashboard owner", object, {
        parameters: period,
        description:
          "Default 30 hari. Berisi ringkasan periode dan periode sebelumnya (panjang sama), omzet harian, metode bayar, omzet per kategori, kinerja dan komisi stylist (aturan SCRUM-19, paket pro-rata per treatment), serta tren treatment. Tren treatment dan kategori mengecualikan kategori 14–19; omzet harian tetap seluruh transaksi. Tidak menghitung peak hour, RFM, churn atau market basket dari data buku lama.",
      }),
    },
    "/api/v1/reports/insights": {
      get: op("Wawasan bisnis berbasis aturan", object, {
        parameters: period,
        description:
          "3–5 insight Bahasa Indonesia dari aturan SCRUM-21 untuk 30 hari yang berakhir di `to` (default hari ini), dibanding 30 hari sebelumnya. `insufficientData` bernilai true bila hari bertransaksi kurang dari ambang.",
      }),
    },
    "/api/v1/reports/forecast": {
      get: op(
        "Prakiraan permintaan 7 hari",
        { type: ["object", "null"] },
        {
          description:
            "Jumlah item per hari dan per kategori untuk tujuh hari setelah transaksi terakhir (paling baru kemarin), dengan rentang 80%. `ready: false` bila riwayatnya belum mencapai `minDays` hari. `model` adalah yang errornya paling kecil saat diuji ke minggu-minggu terakhir: Random Forest atau rata-rata hari yang sama. null bila layanan Business Insight belum dipasang; 502 bila sedang mati.",
        },
      ),
    },
    "/api/v1/reports/business-insight": {
      get: op(
        "Wawasan bisnis dari CSV",
        { type: ["object", "null"] },
        {
          description:
            "Mengambil wawasan dari layanan Business Insight berdasarkan tanggal terakhir dalam CSV data contoh. Mengembalikan null jika layanan belum diaktifkan atau DEMO_DATA=false.",
        },
      ),
    },
    "/api/v1/reports/commissions": {
      get: op("Rekap komisi stylist", object, {
        parameters: [
          ...period,
          {
            name: "staffId",
            in: "query",
            schema: { type: "string" },
            description: "Isi untuk menyertakan detail item stylist ini",
          },
        ],
        description:
          'Baca-saja (SCRUM-8). Default 30 hari. Ringkasan per stylist (item, omzet sebelum diskon, komisi, jumlah item perlu review), rincian per stylist × kategori (item tanpa tarif digabung jadi kategori "Perlu review"), dan `items` per item bila `staffId` diisi. Aturan SCRUM-19: tarif per menu, paket pro-rata dan dibulatkan per treatment, item tanpa tarif lengkap ditahan Rp 0. Status bayar dan penyesuaian belum disimpan (SCRUM-20).',
      }),
    },
    "/api/v1/reports/commissions/export": {
      get: {
        ...op("Ekspor item komisi CSV", object, {
          parameters: [...period, { name: "staffId", in: "query", schema: { type: "string" } }],
        }),
        responses: {
          "200": {
            description: "CSV UTF-8 per item komisi, waktu WIB, urut waktu naik",
            content: { "text/csv": { schema: { type: "string" } } },
          },
          "401": { description: "Sesi admin diperlukan", content: json(ref("Error")) },
        },
      },
    },
    "/api/v1/export": {
      get: {
        ...op("Ekspor transaksi CSV", object, { parameters: period }),
        responses: {
          "200": {
            description: "CSV UTF-8, waktu WIB",
            content: { "text/csv": { schema: { type: "string" } } },
          },
          "401": { description: "Sesi admin diperlukan", content: json(ref("Error")) },
        },
      },
    },
  },
};
