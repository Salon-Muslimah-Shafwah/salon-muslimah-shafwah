/** Tipe respons backend (lihat backend/docs/openapi.json). ID bigint dikirim sebagai string. */
export type Id = string;

export type PriceType = "Fixed" | "Option" | "Range";

export interface Admin {
  id: Id;
  name: string;
  username: string;
  phoneNumber: string | null;
  /** Akun Owner (pertama): satu-satunya yang boleh membuka Kelola akun. */
  isOwner: boolean;
  /** Database berisi data contoh; label "data contoh" wajib tampil. */
  demoData: boolean;
}

/** Baris `GET /admins` (Kelola akun, khusus Owner). */
export interface ManagedAdmin extends Omit<Admin, "demoData"> {
  active: boolean;
}

export interface Category {
  id: Id;
  title: string;
  subTitle: string | null;
  notes: string | null;
}

export interface Treatment {
  id: Id;
  title: string;
  active: boolean;
  categoryId: Id | null;
  priceType: PriceType | null;
  prices: number[] | null;
  /** Nama tiap pilihan harga (mis. S/M/L/XL), urut sama dengan `prices`. */
  priceLabels?: string[] | null;
  staffCommissionType: string | null;
  staffCommissionValue: number | null;
}

export interface TreatmentPackage {
  id: Id;
  title: string;
  active: boolean;
  price: number;
  commissionAmount?: number | null;
  categoryId: Id | null;
  items: { packageId: Id; treatmentId: Id; treatment: Treatment }[];
}

export interface Catalog {
  treatments: Treatment[];
  categories: Category[];
  packages: TreatmentPackage[];
}

export interface Staff {
  id: Id;
  name: string;
  active: boolean | null;
  phoneNumber: string | null;
  role: string | null;
}

export interface Customer {
  id: Id;
  name: string;
  address: string;
  phoneNumber: string;
  birthDate: string | null;
  /** Tanggal mulai member (YYYY-MM-DD); null = pelanggan biasa. */
  memberSince: string | null;
  /** Hari terakhir masih member (inklusif, YYYY-MM-DD); sehari setelahnya berakhir otomatis. */
  memberUntil: string | null;
  /** Terakhir tanggal lahir diisi/diubah; tanggal lahir terkunci setahun sesudahnya. */
  birthDateChangedAt: string | null;
  lastVisitDate: string;
  visitCount: number;
  totalVisitCount: number;
}

/** Respons simpan pelanggan/jadi member; `grantedVoucher` = voucher ultah yang langsung terbit. */
export interface SavedCustomer extends Customer {
  grantedVoucher: MemberVoucher | null;
}

export type BirthdayVoucherReason =
  "general" | "not-member" | "member-expired" | "no-template" | "inactive-template" | "no-window";

export type MembershipState = "none" | "active" | "expiring" | "expired";
/** Status keanggotaan hari ini; `daysLeft` 0 = berakhir hari ini. */
export interface MembershipStatus {
  state: MembershipState;
  daysLeft: number | null;
}
/** Filter daftar pelanggan; `active` termasuk yang segera berakhir. */
export type MembershipFilter = "active" | "expiring" | "expired" | "none";

export interface MembershipSettings {
  /** Lama masa member untuk pendaftaran dan perpanjangan berikutnya. */
  periodMonths: number;
}

/** GET /customers/:id/birthday-voucher. */
export interface BirthdayVoucherStatus {
  /** Keanggotaan masih berlaku hari ini (aktif atau segera berakhir). */
  member: boolean;
  memberSince: string | null;
  memberUntil: string | null;
  membership: MembershipStatus;
  birthDate: string | null;
  /** Dasar masa voucher: hari ultah, atau ulang tahun keanggotaan bila tanggal lahir kosong. */
  basis: "birthday" | "anniversary" | null;
  eligible: boolean;
  reason: BirthdayVoucherReason | null;
  /** Masa voucher yang sedang berjalan dan belum diambil. */
  window: { cycle: number; start: string; end: string } | null;
  /** Awal masa voucher berikutnya. */
  next: string | null;
  /** Voucher ultah aktif, atau voucher tahun ini. */
  voucher: MemberVoucher | null;
  birthDateLockedUntil: string | null;
  template: {
    id: Id;
    active: boolean;
    discountType: DiscountType;
    discountValue: number;
    minimumTransaction: number;
    validityDays: number;
  } | null;
}

export interface Page<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}

export type PaymentMethod = "CASH" | "QRIS" | "TRANSFER";

export interface SaleItem {
  id: Id;
  transactionId: Id;
  /** Harga normal item sebelum diskon voucher. */
  price: number;
  treatmentType: "SINGLE" | "PACKAGE" | null;
  treatmentId: Id | null;
  treatmentPackageId: Id | null;
  /** Stylist pelaksana (staff.id). */
  employeeId: Id;
  /** Persen komisi yang dibekukan saat transaksi; null = menu belum bertarif. */
  commissionPercent: number | null;
  treatment: Treatment | null;
  package: Omit<TreatmentPackage, "items"> | null;
  staff: Staff;
}

export interface SaleVoucher {
  id: Id;
  code: string;
  snapshotName: string | null;
}

/** Respons POST /sales dan GET /sales/{id}. `date` = jam dinding WIB dengan offset +07:00. */
export interface Sale {
  id: Id;
  actualPrice: number;
  date: string;
  notes: string | null;
  paymentMethod: PaymentMethod;
  customerId: Id;
  employeeId: Id;
  voucherDiscountAmount: number;
  items: SaleItem[];
  customer: Customer;
  staff: Staff;
  usedVouchers: SaleVoucher[];
}

export interface SaleInput {
  requestKey: string;
  customerId: Id;
  employeeId: Id;
  paymentMethod: PaymentMethod;
  verified: boolean;
  notes?: string | null;
  voucherId?: Id;
  /** Reservasi yang dilayani; backend menandainya Selesai saat transaksi tersimpan. */
  appointmentId?: Id;
  items: (
    | { treatmentType: "SINGLE"; treatmentId: Id; employeeId: Id; price?: number }
    | { treatmentType: "PACKAGE"; treatmentPackageId: Id; employeeId: Id; price?: number }
  )[];
}

export interface CustomerDetail extends Customer {
  _count: { transactions: number; vouchers: number };
}

/** Item riwayat GET /customers/{id}/treatments (satu baris = satu pekerjaan stylist). */
export interface TreatmentHistoryItem extends Omit<SaleItem, "staff"> {
  staff: Staff;
  transaction: Pick<
    Sale,
    "id" | "date" | "notes" | "paymentMethod" | "actualPrice" | "voucherDiscountAmount"
  >;
}

export interface TreatmentHistoryPage extends Page<TreatmentHistoryItem> {
  customer: { id: Id; name: string };
}

export type DiscountType = "PERCENTAGE" | "FIXED_AMOUNT";
export type VoucherStatus = "ACTIVE" | "USED" | "EXPIRED";

export interface MemberVoucher {
  id: Id;
  code: string;
  status: VoucherStatus;
  assignedAt: string;
  expiresAt: string;
  customerId: Id;
  templateId: Id;
  usedTransactionId: Id | null;
  snapshotName: string | null;
  snapshotDescription: string | null;
  snapshotAppliesToAll: boolean | null;
  snapshotDiscountType: DiscountType | null;
  snapshotDiscountValue: number | null;
  snapshotMinTrx: number | null;
  snapshotValidityDays: number | null;
  treatments: { treatmentId: Id }[];
  packages: { treatmentPackageId: Id }[];
}

export interface VoucherTemplate {
  id: Id;
  name: string;
  active: boolean;
  description: string | null;
  discountType: DiscountType;
  discountValue: number;
  minimumTransaction: number;
  validityDays: number;
  appliesToAll: boolean;
  createdAt: string | null;
  treatments: { treatmentId: Id }[];
  packages: { treatmentPackageId: Id }[];
}

export interface VoucherTemplateInput {
  name: string;
  active: boolean;
  description: string | null;
  discountType: DiscountType;
  discountValue: number;
  minimumTransaction: number;
  validityDays: number;
  appliesToAll: boolean;
  treatmentIds: Id[];
  packageIds: Id[];
}

/** GET /reports — agregasi dashboard owner. Field lama memakai bigint (dikirim sebagai string). */
export interface ReportSummary {
  omzet: number;
  transaksi: number;
  rataRataTiket: number;
  komisi: number;
}

export interface Report {
  from: string;
  to: string;
  previousFrom: string;
  previousTo: string;
  lastTransactionDate: string | null;
  summary: ReportSummary;
  previousSummary: ReportSummary;
  daily: {
    tanggal: string;
    totalTransaksi: number | string;
    jumlahStylist: number | string;
    totalOmzet: number;
    rataRataTiket: number;
  }[];
  previousDaily: { tanggal: string; totalOmzet: number; totalTransaksi: number }[];
  treatments: { id: Id; title: string; totalPekerjaan: number | string; totalHarga: number }[];
  payments: { metode: PaymentMethod | string; transaksi: number; omzet: number }[];
  categories: { kategori: string; item: number; omzet: number }[];
  staff: {
    id: Id;
    nama: string;
    item: number;
    omzet: number;
    komisi: number;
    perluReview: number;
  }[];
  caveats: string[];
}

export type InsightLevel = "peringatan" | "peluang" | "info";

/** GET /reports/insights — wawasan berbasis aturan SCRUM-21. */
/** Segmen RFM SCRUM-24, urutan dari terbaik. */
export type MemberSegment = "Champions" | "Loyal" | "Potensial" | "At Risk" | "Tidak Aktif";

export interface SegmentMember {
  id: Id;
  name: string;
  phoneNumber: string;
  segment: MemberSegment;
  /** Tanggal kunjungan terakhir (YYYY-MM-DD) dalam jendela. */
  lastVisit: string;
  recencyDays: number;
  /** Jumlah hari berbeda member datang dalam jendela. */
  frequency: number;
  /** Total harga item dalam jendela (sebelum diskon voucher). */
  monetary: number;
  r: number;
  f: number;
  m: number;
}

/** GET /customers/segments — segmen RFM per member, jendela `lookbackDays` hari s.d. `to`. */
export interface CustomerSegments {
  from: string;
  to: string;
  lookbackDays: number;
  summary: {
    members: number;
    spend: number;
    counts: Record<MemberSegment, number>;
    spendBySegment: Record<MemberSegment, number>;
  };
  members: SegmentMember[];
}

export interface InsightResult {
  generatedAt: string;
  from: string;
  to: string;
  label: string;
  minDays: number;
  insufficientData: boolean;
  activeDays: number;
  items: {
    id: string;
    level: InsightLevel;
    topic: string;
    headline: string;
    message: string;
    action: string;
  }[];
}

interface ForecastRange {
  items: number;
  low: number;
  high: number;
}
/** GET /reports/forecast: prakiraan jumlah item tujuh hari setelah `to`. */
export type Forecast =
  | { ready: false; days: number; minDays: number }
  | {
      ready: true;
      to: string;
      model: "random_forest" | "rata_hari_sama";
      error: number;
      daily: ({ date: string } & ForecastRange)[];
      categories: ({ name: string; lastWeek: number } & ForecastRange)[];
    };

export interface BusinessInsightResult {
  to: string;
  label: string;
  warnings: string[];
  items: InsightResult["items"];
}

/** Baris ringkasan per stylist di GET /reports/commissions. */
export interface CommissionStylist {
  id: Id;
  nama: string;
  item: number;
  /** Harga item sebelum diskon voucher. */
  omzet: number;
  komisi: number;
  /** Item dari menu tanpa tarif komisi (ditahan Rp 0). */
  perluReview: number;
}

/** Rincian stylist × kategori. Item tanpa tarif digabung menjadi kategori "Perlu review". */
export interface CommissionCategory {
  staffId: Id;
  kategori: string;
  review: boolean;
  tarifMin: number | null;
  tarifMax: number | null;
  item: number;
  omzet: number;
  komisi: number;
}

export interface CommissionItem {
  id: Id;
  transaksiId: Id;
  /** Jam dinding WIB, "YYYY-MM-DDTHH:MM:SS". */
  tanggal: string;
  staffId: Id;
  stylist: string;
  menu: string;
  kategori: string;
  harga: number;
  /** null = menu tanpa tarif komisi. */
  persen: number | null;
  komisi: number;
}

/** GET /reports/commissions — rekap komisi stylist (SCRUM-8, aturan SCRUM-19). */
export interface CommissionReport {
  from: string;
  to: string;
  lastTransactionDate: string | null;
  stylists: CommissionStylist[];
  categories: CommissionCategory[];
  /** Hanya terisi bila `staffId` dikirim. */
  items: CommissionItem[] | null;
}

/** Pengaturan gaji per staf. `dailySalary` di sini adalah tarif per hari kerja. */
export interface PayrollSetting {
  id: Id;
  staffId: Id;
  baseSalary: number;
  dailySalary: number;
  fridayBonusEnabled: boolean;
  fridayBonusAmount: number;
  targetRevenue: number;
  targetBonusAmount: number;
  quarterlyRewardAmount: number;
  /** "YYYY-MM"; reward jatuh di bulan ke-3, 6, 9, … sejak bulan ini. */
  quarterlyRewardStartMonth: string | null;
  expenseCategoryId: string | null;
  expenseCategoryName: string | null;
  expenseKind: string | null;
}

export interface PayrollAdjustment {
  id: Id;
  payrollId: Id;
  title: string;
  amount: number;
  /** "YYYY-MM-DD" */
  date: string;
  notes: string | null;
}

/** Rekap gaji bulanan tersimpan. `dailySalary` di sini sudah akumulasi tarif × hari kerja. */
export interface Payroll {
  id: Id;
  staffId: Id;
  month: string;
  workDays: number;
  baseSalary: number;
  dailySalary: number;
  fridayBonusEnabled: boolean;
  fridayBonusAmount: number;
  quarterlyReward: number;
  targetRevenue: number;
  targetBonusAmount: number;
  notes: string | null;
  /** Jam dinding WIB berzona "+07:00". */
  paidAt: string | null;
  paymentMethod: "CASH" | "TRANSFER" | null;
  financeExpenseId: Id | null;
  bonuses: PayrollAdjustment[];
  deductions: PayrollAdjustment[];
  total: number;
}

/** Hitungan server dengan hari kerja tertentu (SCRUM-19). */
export interface PayrollDraft {
  baseSalary: number;
  dailyRate: number;
  workDays: number;
  dailySalary: number;
  fridayBonusEnabled: boolean;
  fridayBonusAmount: number;
  targetRevenue: number;
  targetReached: boolean;
  targetBonusAmount: number;
  quarterlyReward: number;
  komisi: number;
  total: number;
}

export interface PayrollPreviewRow {
  staffId: Id;
  nama: string;
  active: boolean;
  item: number;
  omzet: number;
  komisi: number;
  perluReview: number;
  /** Hari dengan minimal satu item dikerjakan; saran awal hari kerja. */
  hariBertransaksi: number;
  setting: PayrollSetting | null;
  draft: PayrollDraft | null;
  payroll: Payroll | null;
}

/** GET /payroll/preview?month= */
export interface PayrollPreview {
  month: string;
  from: string;
  to: string;
  started: boolean;
  finished: boolean;
  rows: PayrollPreviewRow[];
}

// ---------------------------------------------------------------------------
// Reservasi janji temu (SCRUM-51)

export type AppointmentStatus = "NEW" | "CONFIRMED" | "DONE" | "CANCELLED";
export type AppointmentSource = "FORM" | "CHATBOT" | "WHATSAPP" | "GOOGLE_MAPS" | "PHONE";

export interface AppointmentItem {
  treatmentType: "SINGLE" | "PACKAGE";
  refId: Id;
  title: string;
  priceType: PriceType | null;
  prices: number[] | null;
  active: boolean;
}

export interface Appointment {
  id: Id;
  /** "RSV-0012" */
  code: string;
  customerName: string;
  /** Format 08… */
  phoneNumber: string;
  customerId: Id | null;
  customer: { id: Id; name: string } | null;
  /** YYYY-MM-DD */
  date: string;
  /** HH:MM jam dinding WIB */
  time: string;
  /** null = stylist bebas */
  staffId: Id | null;
  staff: { id: Id; name: string } | null;
  notes: string | null;
  source: AppointmentSource;
  status: AppointmentStatus;
  cancelReason: string | null;
  /** Lewat tautan WhatsApp; null = tidak perlu (dicatat kasir atau data lama). */
  customerConfirmation: "PENDING" | "CONFIRMED" | null;
  transactionId: Id | null;
  transaction: { id: Id; date: string; actualPrice: number } | null;
  createdAt: string;
  /** Teks untuk tombol WhatsApp manual, sama dengan yang dikirim otomatis. */
  whatsappText: string;
  /** Pesan otomatis terakhir; null = belum pernah ada. */
  whatsapp: WhatsappMessage | null;
  items: AppointmentItem[];
}

export type WhatsappKind =
  "REQUEST" | "CONFIRMED" | "CANCELLED" | "RESCHEDULED" | "REMINDER" | "TEST";
/** SKIPPED = sengaja tidak dikirim; alasannya di `reason`. */
export type WhatsappMessageStatus = "PENDING" | "SENDING" | "SENT" | "FAILED" | "SKIPPED";

export interface WhatsappMessage {
  id: Id;
  kind: WhatsappKind;
  status: WhatsappMessageStatus;
  reason: string | null;
  at: string;
}

export interface WhatsappHistoryItem extends WhatsappMessage {
  phoneNumber: string;
  body: string;
  /** null = pesan uji */
  customerName: string | null;
  visitDate: string | null;
  visitTime: string | null;
}

export interface WhatsappSettings {
  sendConfirmed: boolean;
  sendCancelled: boolean;
  sendRescheduled: boolean;
  sendReminder: boolean;
  /** Minta konfirmasi pelanggan dan batalkan yang lewat 24 jam. */
  autoCancel: boolean;
  /** "HH:00" */
  reminderTime: string;
}

export type WhatsappState =
  "UNREACHABLE" | "DISCONNECTED" | "STARTING" | "SCAN" | "PASSKEY" | "CONNECTED" | "FAILED";

export interface WhatsappOverview {
  enabled: true;
  /** test = hanya mengirim ke nomor uji yang diatur di server */
  mode: "test" | "live";
  testNumberCount: number;
  state: WhatsappState;
  phone: string | null;
  name: string | null;
  /** Terisi bila WhatsApp membatasi nomor ini; antrean berhenti. */
  restriction: { until: string | null } | null;
  settings: WhatsappSettings;
  counts: { pending: number; sentToday: number; failedToday: number };
}

/** Tanggal (time null = seharian) atau satu jam yang ditutup untuk reservasi publik. */
export interface AppointmentClosure {
  id: Id;
  date: string;
  time: string | null;
  reason: string | null;
}

export interface AppointmentSettings {
  slotCapacity: number;
  /** Mulai hari ini; `booked` = reservasi terbuka yang terkena dan perlu dikabari. */
  closures: (AppointmentClosure & { booked: number })[];
}

export interface ScheduleSlot {
  time: string;
  /** SOON = belum lewat, tapi terlalu dekat untuk dipesan online (hanya dari endpoint publik). */
  state: "OPEN" | "LAST" | "FULL" | "CLOSED" | "SOON" | "PASSED";
  busyStaff: Id[];
  /** Hanya dari endpoint kasir. */
  used?: number;
}

export interface ScheduleDay {
  date: string;
  state: "OPEN" | "ALMOST" | "FULL" | "CLOSED" | "PASSED";
  slots: ScheduleSlot[];
}

/** Jadwal satu bulan: `/public/appointment-availability` dan `/appointments/availability`. */
export interface ScheduleMonth {
  month: string;
  today: string;
  now: string;
  lastDate: string;
  /** Hanya dari endpoint kasir. */
  capacity?: number;
  days: ScheduleDay[];
}

export interface AppointmentDay {
  date: string;
  capacity: number;
  /** Penutupan seharian. */
  closure: AppointmentClosure | null;
  hours: {
    time: string;
    /** false = di luar jam booking biasa, muncul karena ada reservasi yang dicatat kasir. */
    bookable: boolean;
    used: number;
    closure: AppointmentClosure | null;
  }[];
  appointments: Appointment[];
  counts: Record<AppointmentStatus, number>;
  perStaff: { staffId: Id | null; name: string; count: number }[];
  pendingNew: { total: number; nextDate: string | null };
}

export interface AppointmentCalendar {
  month: string;
  capacity: number;
  closures: AppointmentClosure[];
  days: {
    date: string;
    total: number;
    newCount: number;
    appointments: { id: Id; time: string; customerName: string; status: AppointmentStatus }[];
  }[];
}

export interface AppointmentOptions {
  categories: { id: Id; title: string }[];
  treatments: {
    id: Id;
    title: string;
    categoryId: Id | null;
    priceType: PriceType | null;
    prices: number[] | null;
  }[];
  packages: { id: Id; title: string; price: number; contents: string[] }[];
  staff: { id: Id; name: string }[];
  slots: string[];
  /** Hari ini dan jam sekarang (WIB) menurut server. */
  today: string;
  now: string;
  lastDate: string;
}

export type AppointmentChoice = { treatmentId: Id } | { treatmentPackageId: Id };

export interface AppointmentInput {
  customerName: string;
  phoneNumber: string;
  date: string;
  time: string;
  staffId: Id | null;
  notes: string | null;
  items: AppointmentChoice[];
  /** Catat Reservasi: member yang dipilih kasir. Tanpa ini, backend menautkan lewat nomor yang sama. */
  customerId?: Id;
}

/** Jawaban chatbot publik (`POST /public/chat`). */
export interface ChatReply {
  answer: string;
  /** Chatbot menawarkan reservasi; arahkan ke formulir /janji-temu. */
  reservation: boolean;
}

/** Ringkasan yang dikembalikan ke pelanggan setelah mengirim formulir publik. */
export interface AppointmentReceipt {
  code: string;
  customerName: string;
  date: string;
  time: string;
  status: AppointmentStatus;
  staff: string | null;
  items: string[];
  /** Tautan konfirmasi dikirim ke WhatsApp pelanggan. */
  confirmByWhatsapp: boolean;
}

/** Halaman yang dibuka pelanggan dari pesan WhatsApp. */
export interface AppointmentConfirmation {
  code: string;
  firstName: string;
  date: string;
  time: string;
  status: AppointmentStatus;
  staff: string | null;
  items: string[];
  confirmed: boolean;
}

// Tutup Kasir (SCRUM-52)
export type ClosingStatus = "MATCH" | "SURPLUS" | "DEFICIT";
export type OpeningCashMode = "AUTO" | "MANUAL";
export type ClosingMethod = "CASH" | "QRIS" | "TRANSFER";

export interface MethodTotals {
  count: number;
  total: number;
}

export type MethodSales = Record<ClosingMethod, MethodTotals>;

export interface Denominations {
  /** Lembar per pecahan, kunci "100000", "50000", … */
  counts: Partial<Record<string, number>>;
  coins: number;
}

export interface CashClosing {
  id: Id;
  date: string;
  openingCash: number;
  openingCashSource: OpeningCashMode;
  cashSales: number;
  cashOut: number;
  cashOutNote: string | null;
  expectedCash: number;
  actualCash: number;
  difference: number;
  status: ClosingStatus;
  notes: string | null;
  sales: MethodSales;
  qrisChecked: boolean;
  transferChecked: boolean;
  denominations: Denominations | null;
  cashierName: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ClosingDay {
  date: string;
  today: string;
  /** Tanggal paling lama yang masih boleh ditutup (30 hari ke belakang). */
  firstDate: string;
  sales: MethodSales & { transactionCount: number; total: number };
  closing: CashClosing | null;
  canCorrect: boolean;
  /** Transaksi yang masuk setelah kasir ditutup. */
  lateSales: { count: number; cash: number } | null;
  /** Modal awal tutup kasir terakhir sebelum tanggal ini (mode Otomatis). */
  lastOpening: { amount: number; date: string } | null;
  history: {
    date: string;
    transactionCount: number;
    total: number;
    cashSales: number;
    closing: CashClosing | null;
  }[];
}

export interface CashClosingInput {
  openingCashMode: OpeningCashMode;
  openingCash?: number | null;
  cashOut: number;
  cashOutNote?: string | null;
  actualCash: number;
  denominations?: Denominations | null;
  qrisChecked: boolean;
  transferChecked: boolean;
  notes?: string | null;
}
