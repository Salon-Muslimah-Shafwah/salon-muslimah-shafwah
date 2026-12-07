import { z } from "zod";
import * as v from "./lib/validation.js";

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
  staffCommissionType: nullableText,
  staffCommissionValue: z.number().nullable(),
});
const customer = z.object({
  id,
  name: z.string(),
  address: z.string(),
  phoneNumber: z.string(),
  birthDate: z.iso.date().nullable(),
  lastVisitDate: date,
  totalVisitCount: z.number().int(),
  visitCount: z.number().int(),
});
const staff = z.object({
  id,
  name: z.string(),
  active: z.boolean().nullable(),
  phoneNumber: nullableText,
  role: nullableText,
});
const admin = z.object({ id, name: z.string(), username: z.string(), phoneNumber: nullableText });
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
    }),
  ),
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
  AdminInput: v.adminSchema.partial(),
  CustomerInput: v.customerSchema,
  CustomerPatch: v.customerSchema.partial(),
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
};
const outputs = {
  Error: z.object({ message: z.string() }),
  Admin: admin,
  Category: category,
  Treatment: treatment,
  Customer: customer,
  Staff: staff,
  Sale: sale,
  CustomerPage: paged(customer),
  SalePage: paged(sale),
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
      "Skema shafwah_be sesuai kamus data PDF, dengan employee diganti admin tunggal. Login username/password bcrypt; tidak ada registrasi akun. Staf dan pelanggan tidak dapat login. ID bigint dikirim sebagai string; uang berupa angka Rupiah hingga dua desimal. Timestamp operasional disimpan sebagai waktu lokal WIB tanpa zona di PostgreSQL, dikirim dengan +07:00; tanggal kalender YYYY-MM-DD. Mutasi wajib JSON maksimal 20.000 byte dan Origin yang diizinkan. API reservasi, produk, poin, tier dan refund lama sudah dilepas karena tidak ada pada skema PDF. Laporan historis hanya mendukung agregasi tanggal, bukan jam/retensi/keranjang.",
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
      post: op("Login admin tunggal", object, { input: "LoginInput", public: true }),
    },
    "/api/v1/auth/logout": { post: op("Cabut sesi", object, { public: true }) },
    "/api/v1/auth/session": { get: op("Baca sesi admin", object, { public: true }) },
    "/api/v1/me": {
      get: op("Profil admin tanpa password", ref("Admin")),
      patch: op("Ubah admin; perubahan password mencabut seluruh sesi", ref("Admin"), {
        input: "AdminInput",
      }),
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
        public: true,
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
        ],
      }),
      post: op("Tambah pelanggan tanpa akun login", ref("Customer"), { input: "CustomerInput" }),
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
      patch: op("Ubah profil pelanggan", ref("Customer"), {
        input: "CustomerPatch",
        parameters: [pathId],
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
          "employeeId header/item merujuk staff.id, bukan admin. Harga divalidasi dari katalog. Satu item = satu pekerjaan, tanpa quantity. requestKey UUID wajib untuk retry; payload berbeda dengan key sama ditolak. Voucher dikunci dan dipakai sekali. TRANSFER/QRIS memerlukan verified:true. visitCount dan totalVisitCount bertambah sekali per transaksi.",
      }),
    },
    "/api/v1/sales/{id}": { get: op("Detail transaksi", ref("Sale"), { parameters: [pathId] }) },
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
          "Default 30 hari. Berisi ringkasan periode dan periode sebelumnya (panjang sama), omzet harian, metode bayar, omzet per kategori, kinerja dan komisi stylist (aturan SCRUM-19, paket 10%), serta tren treatment. Tren treatment dan kategori mengecualikan kategori 14–19; omzet harian tetap seluruh transaksi. Tidak menghitung peak hour, RFM, churn atau market basket dari data buku lama.",
      }),
    },
    "/api/v1/reports/insights": {
      get: op("Wawasan bisnis berbasis aturan", object, {
        parameters: period,
        description:
          "3–5 insight Bahasa Indonesia dari aturan SCRUM-21 untuk 30 hari yang berakhir di `to` (default hari ini), dibanding 30 hari sebelumnya. `insufficientData` bernilai true bila hari bertransaksi kurang dari ambang.",
      }),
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
          'Baca-saja (SCRUM-8). Default 30 hari. Ringkasan per stylist (item, omzet sebelum diskon, komisi, jumlah item perlu review), rincian per stylist × kategori (item tanpa tarif digabung jadi kategori "Perlu review"), dan `items` per item bila `staffId` diisi. Aturan SCRUM-19: tarif per menu, paket 10%, menu tanpa tarif Rp 0. Status bayar dan penyesuaian belum disimpan (SCRUM-20).',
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
