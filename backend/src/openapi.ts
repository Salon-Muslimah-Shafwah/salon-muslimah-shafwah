import { z } from "zod";
import * as v from "./lib/validation.js";

const id = z.string();
const date = z.iso.datetime({ offset: true });
const integer = z.number().int();
const named = z.object({ name: z.string() });
const message = z.object({ message: z.string() });
const tier = z.object({ id, name: z.string(), discountBps: integer });
const membership = z.object({
  customerId: id,
  tierId: id,
  expiresAt: date.nullable(),
  tier: tier.optional(),
});
const category = z.object({ id, name: z.string() });
const service = z.object({
  id,
  categoryId: id,
  name: z.string(),
  description: z.string(),
  price: integer,
  duration: integer,
  image: z.string().nullable(),
  active: z.boolean(),
  category: category.optional(),
});
const product = z.object({
  id,
  sku: z.string(),
  name: z.string(),
  cost: integer.nullable(),
  price: integer,
  stock: integer,
  threshold: integer,
  active: z.boolean(),
});
const customer = z.object({
  id,
  userId: id.nullable(),
  name: z.string(),
  phone: z.string(),
  email: z.string().nullable(),
  notes: z.string(),
  createdAt: date,
  membership: membership.nullable().optional(),
  _count: z.object({ reservations: integer }).optional(),
});
const point = z.object({
  id,
  customerId: id,
  saleId: id,
  kind: z.string(),
  amount: integer,
  createdAt: date,
});
const settings = v.settingsSchema.extend({ id: integer });
const hour = z.object({ weekday: integer, opens: integer, closes: integer, closed: z.boolean() });
const holiday = z.object({ date: z.string(), reason: z.string() });
const user = z.object({ id, name: z.string(), email: z.string(), role: z.string() });
const reservationService = z.object({
  id,
  reservationId: id,
  serviceId: id,
  name: z.string(),
  unitPrice: integer,
  duration: integer,
  position: integer,
});
const reservation = z.object({
  id,
  requestKey: id,
  customerId: id,
  staffId: id,
  startsAt: date,
  endsAt: date,
  blockedUntil: date,
  status: z.enum(["PENDING", "CONFIRMED", "IN_PROGRESS", "COMPLETED", "CANCELLED", "NO_SHOW"]),
  createdAt: date,
  customer: named.optional(),
  staff: z.object({ user: named }).optional(),
  services: z.array(reservationService).optional(),
  sale: z.object({ id, invoice: z.string() }).nullable().optional(),
});
const saleItem = z.object({
  id,
  saleId: id,
  serviceId: id.nullable(),
  productId: id.nullable(),
  name: z.string(),
  unitPrice: integer,
  quantity: integer,
  discount: integer,
  tax: integer,
  total: integer,
});
const payment = z.object({
  id,
  saleId: id,
  kind: z.string(),
  method: z.enum(["CASH", "BANK_TRANSFER", "QRIS_MANUAL"]),
  amount: integer,
  tendered: integer,
  createdAt: date,
});
const sale = z.object({
  id,
  invoice: z.string(),
  requestKey: id,
  createdBy: id,
  customerId: id.nullable(),
  reservationId: id.nullable(),
  status: z.enum(["PAID", "REFUNDED"]),
  subtotal: integer,
  discount: integer,
  tax: integer,
  total: integer,
  membershipName: z.string().nullable(),
  discountBps: integer,
  redeemedPoints: integer,
  earnedPoints: integer,
  pointValue: integer,
  refundReason: z.string().nullable(),
  refundedAt: date.nullable(),
  createdAt: date,
  customer: named.nullable().optional(),
  items: z.array(saleItem).optional(),
  payments: z.array(payment).optional(),
});
const staff = z.object({
  id,
  userId: id,
  user: user.extend({ active: z.boolean() }),
  services: z.array(z.object({ staffId: id, serviceId: id })),
  workingHours: z.array(
    z.object({ staffId: id, weekday: integer, opens: integer, closes: integer }),
  ),
  timeOff: z.array(z.object({ id, staffId: id, startsAt: date, endsAt: date })),
});
const movement = z.object({
  id,
  productId: id,
  saleId: id.nullable(),
  kind: z.string(),
  amount: integer,
  reason: z.string(),
  createdAt: date,
});
const audit = z.object({
  id,
  actorId: id,
  action: z.string(),
  entityId: id,
  detail: z.unknown(),
  createdAt: date,
  actor: named,
});

const inputs = {
  EmptyInput: z.object({}),
  LoginInput: v.loginSchema,
  RegisterInput: v.registerSchema,
  ProfileInput: v.profileSchema,
  BookingInput: v.bookingSchema,
  ReservationUpdateInput: v.reservationUpdateSchema,
  SaleInput: v.saleSchema,
  CustomerInput: v.customerSchema,
  MembershipInput: v.membershipSchema,
  ServiceInput: v.serviceSchema,
  ServicePatchInput: v.serviceSchema.partial(),
  ProductInput: v.productSchema,
  ProductPatchInput: v.productSchema.partial(),
  StockInput: v.stockSchema,
  RefundInput: v.refundSchema,
  SettingsInput: v.settingsSchema,
  HoursInput: v.hoursSchema,
  TierInput: v.tierSchema,
  StaffCreateInput: v.staffCreateSchema,
  StaffUpdateInput: v.staffUpdateSchema,
};
const outputs = {
  Message: message,
  Error: message,
  Id: z.object({ id }),
  Tier: tier,
  Membership: membership,
  Category: category,
  Service: service,
  Product: product,
  Customer: customer,
  Reservation: reservation,
  Sale: sale,
  Staff: staff,
  Movement: movement,
  Audit: audit,
  Login: user.omit({ email: true }),
  Session: z.object({
    user: z
      .object({ id, role: z.string(), customerId: id.optional(), staffId: id.optional() })
      .nullable(),
  }),
  Me: user.extend({
    balance: integer,
    customer: z
      .object({
        id,
        name: z.string(),
        phone: z.string(),
        membership: membership.nullable(),
        points: z.array(point),
      })
      .nullable(),
  }),
  Catalog: z.object({
    services: z.array(service),
    products: z.array(product),
    categories: z.array(category),
    tiers: z.array(tier),
    settings,
  }),
  Settings: z.object({ settings, hours: z.array(hour), holidays: z.array(holiday) }),
  BusinessSettings: settings,
  Storefront: z.object({
    services: z.array(service),
    settings: settings.pick({
      name: true,
      address: true,
      whatsapp: true,
      demoMode: true,
      cancellationHours: true,
    }),
    hours: z.array(hour),
    categories: z.array(category.extend({ _count: z.object({ services: integer }) })),
  }),
  Slot: z.object({ startsAt: date, time: z.string(), staffId: id, staffName: z.string() }),
  Report: z.object({
    chart: z.array(z.object({ day: z.string(), sales: integer, refunds: integer })),
    todaySales: integer,
    todayRefunds: integer,
    customers: integer,
    members: integer,
    bookings: integer,
    completed: integer,
    popular: z.array(
      z.object({ name: z.string(), _sum: z.object({ quantity: integer.nullable() }) }),
    ),
    recentSales: z.array(
      sale.pick({
        id: true,
        invoice: true,
        total: true,
        status: true,
        createdAt: true,
        customer: true,
      }),
    ),
  }),
};

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const array = (name: string) => ({ type: "array", items: ref(name) });
const json = (schema: object) => ({ "application/json": { schema } });
const idParameter = {
  name: "id",
  in: "path",
  required: true,
  schema: { type: "string", minLength: 1, maxLength: 100 },
};
const parameter = (
  name: string,
  schema: object = { type: "string", maxLength: 100 },
  required = false,
) => ({ name, in: "query", required, schema });
type OperationOptions = {
  input?: string;
  public?: boolean;
  description?: string;
  parameters?: object[];
  example?: object;
};

function operation(summary: string, tag: string, schema: object, options: OperationOptions = {}) {
  return {
    summary,
    tags: [tag],
    description: options.description,
    ...(options.public ? { security: [] } : {}),
    ...(options.parameters ? { parameters: options.parameters } : {}),
    ...(options.input
      ? {
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: ref(options.input),
                ...(options.example ? { example: options.example } : {}),
              },
            },
          },
        }
      : {}),
    responses: {
      "200": { description: "Berhasil", content: json(schema) },
      ...Object.fromEntries(
        [
          [400, "Permintaan atau aturan bisnis tidak valid."],
          [401, "Silakan masuk terlebih dahulu."],
          [403, "Anda tidak memiliki akses atau origin tidak diizinkan."],
          [404, "Data tidak ditemukan."],
          [409, "Data berbenturan atau sudah diproses."],
          [413, "Data terlalu besar (maksimal 20.000 byte)."],
          [415, "Kirim data dalam format JSON."],
          [422, "Validasi input gagal."],
          [429, "Terlalu banyak percobaan."],
          [500, "Permintaan gagal diproses. Silakan coba lagi."],
        ].map(([code, description]) => [
          String(code),
          {
            description,
            content: {
              "application/json": { schema: ref("Error"), example: { message: description } },
            },
          },
        ]),
      ),
    },
  };
}

const op = operation;
const owner = "Hanya OWNER.";
const ops = "OWNER, ADMIN, CASHIER.";
const own = "OWNER, ADMIN, CASHIER; CUSTOMER hanya data miliknya.";

export const openapi = {
  openapi: "3.1.0",
  info: {
    title: "Shafwah Salon API",
    version: "1.0.0",
    description:
      "Backend Express terpisah. Semua mutasi wajib JSON (maksimal 20.000 byte) dan header Origin sesuai FRONTEND_URL atau API_URL. Login mengirim cookie HttpOnly 8 jam; gunakan Axios withCredentials:true. Di Swagger UI, jalankan auth/login sebelum mencoba endpoint terlindungi. Semua uang berupa integer Rupiah, timestamp ISO 8601 dengan offset, tampilan jadwal WIB. Gen AI dan Data Science belum diimplementasikan sesuai lingkup saat ini.",
  },
  servers: [{ url: "/", description: "Server backend ini" }],
  security: [{ cookieAuth: [] }],
  tags: [
    "Publik",
    "Auth",
    "Akun",
    "Reservasi",
    "Pelanggan",
    "Penjualan",
    "Katalog",
    "Staf",
    "Pengaturan",
    "Laporan",
    "Operasional",
  ].map((name) => ({ name })),
  components: {
    securitySchemes: {
      cookieAuth: {
        type: "apiKey",
        in: "cookie",
        name: "shafwah.session",
        description: "Cookie otomatis dari POST /api/v1/auth/login; token tidak dibaca JavaScript.",
      },
    },
    schemas: Object.fromEntries([
      ...Object.entries(inputs).map(([name, schema]) => [
        name,
        z.toJSONSchema(schema, { io: "input" }),
      ]),
      ...Object.entries(outputs).map(([name, schema]) => [
        name,
        z.toJSONSchema(schema, { io: "input" }),
      ]),
    ]),
  },
  paths: {
    "/healthz": {
      get: op(
        "Periksa proses backend",
        "Operasional",
        { type: "object", properties: { status: { const: "ok" } }, required: ["status"] },
        { public: true },
      ),
    },
    "/readyz": {
      get: {
        ...op(
          "Periksa koneksi PostgreSQL",
          "Operasional",
          { type: "object", properties: { status: { const: "ready" } } },
          { public: true },
        ),
        responses: {
          "200": {
            description: "Database tersedia",
            content: json({
              type: "object",
              properties: { status: { const: "ready" } },
              required: ["status"],
            }),
          },
          "503": { description: "Database belum tersedia", content: json(ref("Error")) },
        },
      },
    },
    "/api/v1/storefront": {
      get: op("Informasi publik salon", "Publik", ref("Storefront"), { public: true }),
    },
    "/api/v1/categories": {
      get: op("Daftar kategori layanan", "Publik", array("Category"), { public: true }),
    },
    "/api/v1/services": {
      get: op("Daftar layanan aktif", "Publik", array("Service"), {
        public: true,
        parameters: [parameter("categoryId")],
      }),
      post: op("Tambah layanan", "Katalog", ref("Service"), {
        input: "ServiceInput",
        description: owner,
      }),
    },
    "/api/v1/register": {
      post: op("Daftar pelanggan", "Auth", ref("Message"), {
        public: true,
        input: "RegisterInput",
        description:
          "30 pendaftaran per 15 menit secara global. Membuat membership REGULAR; tidak menggabungkan profil walk-in secara otomatis.",
        example: {
          name: "Pelanggan Uji",
          email: "pelanggan@example.com",
          phone: "081234567890",
          password: "password-minimal-12",
        },
      }),
    },
    "/api/v1/auth/login": {
      post: {
        ...op("Masuk", "Auth", ref("Login"), {
          public: true,
          input: "LoginInput",
          description: "10 percobaan per alamat email per 15 menit.",
        }),
        responses: {
          ...op("", "", ref("Login")).responses,
          "200": {
            description: "Berhasil masuk dan membuat sesi",
            headers: {
              "Set-Cookie": {
                schema: { type: "string" },
                description:
                  "shafwah.session=...; HttpOnly; SameSite=Lax; Path=/; Max-Age=28800. Secure pada production.",
              },
            },
            content: json(ref("Login")),
          },
        },
      },
    },
    "/api/v1/auth/logout": {
      post: op("Keluar dan cabut sesi", "Auth", ref("Message"), {
        public: true,
        input: "EmptyInput",
        description: "Kirim body JSON {}. Menghapus sesi di database dan cookie.",
      }),
    },
    "/api/v1/auth/session": {
      get: op("Identitas sesi aktif", "Auth", ref("Session"), {
        public: true,
        description:
          "user:null jika cookie tidak ada, kedaluwarsa, atau akun dinonaktifkan. Role dibaca dari database setiap request.",
      }),
    },
    "/api/v1/me": {
      get: op("Profil, membership, dan poin sendiri", "Akun", ref("Me")),
      patch: op("Ubah profil sendiri", "Akun", ref("Id"), {
        input: "ProfileInput",
        description: "Akun harus memiliki profil pelanggan.",
      }),
    },
    "/api/v1/catalog": {
      get: op("Katalog operasional", "Katalog", ref("Catalog"), {
        description: `${ops} Harga modal produk hanya terlihat oleh OWNER; role lain menerima cost:null.`,
      }),
    },
    "/api/v1/availability": {
      get: op("Slot terapis yang tersedia", "Reservasi", array("Slot"), {
        description: `${ops} CUSTOMER juga diizinkan. Slot hanya informasi; bentrok diperiksa kembali saat booking.`,
        parameters: [
          parameter("day", { type: "string", format: "date" }, true),
          {
            ...parameter(
              "serviceId",
              {
                type: "array",
                items: { type: "string", maxLength: 100 },
                minItems: 1,
                maxItems: 6,
                uniqueItems: true,
              },
              true,
            ),
            style: "form",
            explode: true,
          },
          parameter("staffId"),
        ],
      }),
    },
    "/api/v1/reservations": {
      get: op("Daftar reservasi", "Reservasi", array("Reservation"), {
        description: `${own} STAFF/THERAPIST hanya jadwal yang ditugaskan. Maksimal 100 hasil terbaru.`,
        parameters: [parameter("day", { type: "string", format: "date" })],
      }),
      post: op("Buat reservasi", "Reservasi", ref("Reservation"), {
        input: "BookingInput",
        description: `${ops} CUSTOMER hanya miliknya; customerId dari sesi. RequestKey UUID untuk retry idempoten, maksimal 6 layanan unik, jadwal kelipatan 15 menit dalam 90 hari ke depan. staffId opsional untuk pemilihan otomatis. Maksimal 30 booking per akun per 15 menit.`,
      }),
    },
    "/api/v1/reservations/{id}": {
      patch: op("Ubah status atau jadwalkan ulang", "Reservasi", ref("Reservation"), {
        input: "ReservationUpdateInput",
        parameters: [idParameter],
        description: `${own} CUSTOMER hanya pembatalan/jadwal ulang sebelum batas kebijakan; STAFF/THERAPIST hanya IN_PROGRESS/COMPLETED pada jadwal miliknya. Kirim salah satu: {status} atau {startsAt}.`,
      }),
    },
    "/api/v1/customers": {
      get: op("Cari pelanggan", "Pelanggan", array("Customer"), {
        description: `${ops} Maksimal 100 hasil terbaru.`,
        parameters: [parameter("q")],
      }),
      post: op("Buat pelanggan walk-in", "Pelanggan", ref("Customer"), {
        input: "CustomerInput",
        description: ops,
      }),
    },
    "/api/v1/customers/{id}": {
      patch: op("Ubah pelanggan", "Pelanggan", ref("Customer"), {
        input: "CustomerInput",
        parameters: [idParameter],
        description: ops,
      }),
    },
    "/api/v1/membership/{id}": {
      patch: op("Atur membership pelanggan", "Pelanggan", ref("Membership"), {
        input: "MembershipInput",
        parameters: [idParameter],
        description: `${owner} id adalah ID pelanggan.`,
      }),
    },
    "/api/v1/sales": {
      get: op("Riwayat transaksi", "Penjualan", array("Sale"), {
        description: `${own} Maksimal 100 hasil terbaru; gunakan detail untuk item dan pembayaran.`,
      }),
      post: op("Bayar transaksi", "Penjualan", ref("Sale"), {
        input: "SaleInput",
        description: `${ops} RequestKey UUID wajib untuk retry idempoten. Layanan dari reservationId ditambahkan otomatis dan reservasi harus COMPLETED. Harga, diskon, pajak, dan poin dihitung server. Transfer/QRIS manual memerlukan verified:true dan tendered persis total tagihan.`,
        example: {
          requestKey: "510ee34d-a89a-4a4d-87cc-dea34688ca2e",
          items: [{ id: "id-layanan", kind: "SERVICE", quantity: 1 }],
          method: "CASH",
          tendered: 100000,
          redeemPoints: 0,
        },
      }),
    },
    "/api/v1/sales/{id}": {
      get: op("Detail invoice, item dan pembayaran", "Penjualan", ref("Sale"), {
        parameters: [idParameter],
        description: own,
      }),
    },
    "/api/v1/refund/{id}": {
      post: op("Refund penuh", "Penjualan", ref("Sale"), {
        input: "RefundInput",
        parameters: [idParameter],
        description: `${owner} Membalik stok, pembayaran, dan poin secara atomik sekali. Ditolak jika saldo poin akan negatif.`,
      }),
    },
    "/api/v1/services/{id}": {
      patch: op("Ubah/nonaktifkan layanan", "Katalog", ref("Service"), {
        input: "ServicePatchInput",
        parameters: [idParameter],
        description: owner,
      }),
    },
    "/api/v1/products": {
      post: op("Tambah produk", "Katalog", ref("Product"), {
        input: "ProductInput",
        description: owner,
      }),
    },
    "/api/v1/products/{id}": {
      patch: op("Ubah/nonaktifkan produk", "Katalog", ref("Product"), {
        input: "ProductPatchInput",
        parameters: [idParameter],
        description: owner,
      }),
    },
    "/api/v1/stock/{id}": {
      post: op("Penyesuaian stok", "Katalog", ref("Movement"), {
        input: "StockInput",
        parameters: [idParameter],
        description: `${owner} amount boleh positif/negatif, tidak nol. Stok akhir tidak boleh negatif.`,
      }),
    },
    "/api/v1/staff": {
      get: op("Daftar staf dan shift", "Staf", array("Staff"), { description: owner }),
      post: op("Tambah akun staf", "Staf", ref("Id"), {
        input: "StaffCreateInput",
        description: owner,
      }),
    },
    "/api/v1/staff/{id}": {
      patch: op("Atur status, layanan dan shift staf", "Staf", ref("Message"), {
        input: "StaffUpdateInput",
        parameters: [idParameter],
        description: `${owner} Ditolak jika perubahan melanggar reservasi yang akan datang.`,
      }),
    },
    "/api/v1/settings": {
      get: op("Pengaturan salon", "Pengaturan", ref("Settings"), { description: owner }),
      patch: op("Simpan pengaturan", "Pengaturan", ref("BusinessSettings"), {
        input: "SettingsInput",
        description: owner,
      }),
    },
    "/api/v1/hours": {
      patch: op("Simpan tujuh hari jam buka", "Pengaturan", ref("Message"), {
        input: "HoursInput",
        description: `${owner} weekday:0 Minggu sampai 6 Sabtu; opens/closes dalam menit WIB sejak tengah malam.`,
      }),
    },
    "/api/v1/tiers/{id}": {
      patch: op("Ubah diskon tier", "Pengaturan", ref("Tier"), {
        input: "TierInput",
        parameters: [idParameter],
        description: `${owner} 100 basis poin = 1%.`,
      }),
    },
    "/api/v1/audit": {
      get: op("Jejak audit", "Laporan", array("Audit"), {
        description: `${owner} Maksimal 100 hasil terbaru.`,
      }),
    },
    "/api/v1/reports": {
      get: op("Ringkasan dan laporan 30 hari", "Laporan", ref("Report"), {
        description: `${owner} Penjualan dan refund ditampilkan terpisah; hari mengikuti Asia/Jakarta.`,
      }),
    },
    "/api/v1/export": {
      get: {
        ...op(
          "Ekspor transaksi CSV",
          "Laporan",
          {},
          {
            description: `${owner} Maksimal 10.000 transaksi. CSV UTF-8 dengan BOM dan proteksi formula spreadsheet.`,
          },
        ),
        responses: {
          ...op("", "", {}).responses,
          "200": {
            description: "File transaksi-shafwah.csv",
            content: { "text/csv": { schema: { type: "string" } } },
          },
        },
      },
    },
  },
};
