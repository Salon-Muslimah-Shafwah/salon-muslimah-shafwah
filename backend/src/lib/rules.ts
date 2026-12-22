export class DomainError extends Error {
  constructor(
    message: string,
    public status = 400,
    /** Data tambahan di respons, misalnya `saleId` transaksi yang sudah tersimpan. */
    public data: Record<string, unknown> = {},
  ) {
    super(message);
  }
}
/** Semua akun login memakai peran operasional OWNER; `isOwner` menandai akun Owner yang boleh mengelola akun. */
export type Actor = { id: bigint; role: "OWNER"; isOwner?: boolean };
export const operations = ["OWNER"];
/**
 * Slot jam formulir reservasi publik (SCRUM-51), booking terakhir satu jam sebelum tutup. Jumat mulai
 * 10.00 (`slotsFor` di schedule-rules.ts). Dikonfirmasi Owner 2026-12-14.
 * Kasir boleh mencatat jam lain (kelipatan 15 menit) untuk reservasi dari WhatsApp/telepon.
 */
export const APPOINTMENT_SLOTS = [
  "09:00",
  "10:00",
  "11:00",
  "12:00",
  "13:00",
  "14:00",
  "15:00",
  "16:00",
  "17:00",
] as const;
/** Formulir publik menerima tanggal hari ini sampai +30 hari (WIB). */
export const APPOINTMENT_MAX_DAYS = 30;
/** Batas reservasi aktif (Baru/Dikonfirmasi, hari ini ke depan) per nomor WhatsApp. */
export const APPOINTMENT_ACTIVE_LIMIT = 3;
/** Pecahan uang kertas untuk "Bantu hitung pecahan" di Tutup Kasir (SCRUM-52); koin dijumlah terpisah. */
export const CASH_DENOMINATIONS = [100000, 50000, 20000, 10000, 5000, 2000, 1000] as const;
/** Template voucher ulang tahun dikenali dari namanya (sama dengan frontend). */
export const BIRTHDAY_TEMPLATE_NAME = "Voucher Ulang Tahun";
/** Tanggal lahir terkunci 365 hari setelah diisi/diubah, kecuali koreksi di hari yang sama. */
export const BIRTH_DATE_LOCK_DAYS = 365;
/** Tutup kasir boleh dicatat untuk hari ini sampai 30 hari ke belakang (lupa menutup). */
export const CASH_CLOSING_BACKDAYS = 30;
/** "+62 812-3456-789", "62812…", "812…" → "0812…". */
export function normalizePhone(value: string) {
  const digits = value.replace(/\D/g, "");
  if (digits.startsWith("62")) return `0${digits.slice(2)}`;
  if (digits.startsWith("8")) return `0${digits}`;
  return digits;
}
/** Tambah hari ke tanggal kalender YYYY-MM-DD. */
export function addDays(day: string, days: number) {
  return new Date(new Date(`${day}T00:00:00Z`).getTime() + days * 86400000)
    .toISOString()
    .slice(0, 10);
}

export function allow(actor: Actor | null, roles: readonly string[]) {
  if (!actor) throw new DomainError("Silakan masuk terlebih dahulu.", 401);
  if (!roles.includes(actor.role)) throw new DomainError("Anda tidak memiliki akses.", 403);
  return actor;
}
/** Hanya akun Owner yang boleh menambah, mengubah, atau menonaktifkan akun lain. */
export function requireOwnerAccount(actor: Actor | null) {
  allow(actor, ["OWNER"]);
  if (!actor!.isOwner) throw new DomainError("Hanya Owner yang dapat mengelola akun.", 403);
  return actor!;
}
export function wallTime(instant = new Date()) {
  return new Date(instant.getTime() + 7 * 3600000);
}
export function jakartaParts(instant: Date) {
  const local = wallTime(instant);
  return { day: local.toISOString().slice(0, 10), weekday: local.getUTCDay() };
}
export function dateValue(value: string): Date;
export function dateValue(value: string | null | undefined): Date | null | undefined;
export function dateValue(value: string | null | undefined) {
  return value == null ? value : new Date(`${value}T00:00:00Z`);
}
export function cents(value: number) {
  if (!Number.isFinite(value) || value < 0 || value > 2_000_000_000)
    throw new DomainError("Nominal tidak valid.", 422);
  const result = Math.round(value * 100);
  if (Math.abs(value * 100 - result) > 0.0001)
    throw new DomainError("Maksimal dua angka desimal.", 422);
  return result;
}
export function treatmentPrices(value: string | null) {
  try {
    const prices: unknown = JSON.parse(value ?? "null");
    if (
      !Array.isArray(prices) ||
      !prices.length ||
      prices.some((p) => typeof p !== "number" || !Number.isFinite(p) || p < 0)
    )
      throw new Error();
    return prices as number[];
  } catch {
    throw new DomainError("Harga treatment belum valid. Perbaiki katalog terlebih dahulu.", 409);
  }
}
/** Nama pilihan harga; isi kolom yang rusak dianggap tidak ada, supaya katalog tetap terbuka. */
export function treatmentPriceLabels(value: string) {
  try {
    const labels: unknown = JSON.parse(value);
    return Array.isArray(labels) && labels.every((label) => typeof label === "string")
      ? (labels as string[])
      : null;
  } catch {
    return null;
  }
}
export function treatmentPrice(type: string | null, prices: number[], requested?: number) {
  if (
    type === "Fixed" &&
    prices.length === 1 &&
    (requested === undefined || requested === prices[0])
  )
    return prices[0];
  if (type === "Option" && (requested !== undefined || prices.length === 1)) {
    const value = requested ?? prices[0];
    if (prices.includes(value)) return value;
  }
  if (
    type === "Range" &&
    prices.length === 2 &&
    prices[0] <= prices[1] &&
    requested !== undefined &&
    requested >= prices[0] &&
    requested <= prices[1]
  )
    return requested;
  if (type === "Fixed" && prices.length === 1)
    throw new DomainError(
      "Harga menu sudah berubah. Muat ulang halaman Kasir supaya harganya diperbarui.",
      422,
    );
  throw new DomainError("Pilih harga sesuai tarif treatment.", 422);
}
export interface VoucherScope {
  appliesToAll: boolean;
  treatmentIds: bigint[];
  packageIds: bigint[];
}
/**
 * Apakah voucher berlaku untuk sebuah item. Daftar menu di voucher dibaca menurut `appliesToAll`:
 * false = hanya menu yang tercantum, true = semua menu kecuali yang tercantum (mis. smoothing).
 */
export function voucherCovers(
  scope: VoucherScope,
  item: { treatmentId: bigint | null; treatmentPackageId: bigint | null },
) {
  const listed =
    (item.treatmentId !== null && scope.treatmentIds.includes(item.treatmentId)) ||
    (item.treatmentPackageId !== null && scope.packageIds.includes(item.treatmentPackageId));
  return scope.appliesToAll !== listed;
}
export function voucherDiscount(
  subtotal: number,
  eligible: number,
  type: string | null,
  value: number | null,
  minimum: number | null,
) {
  const total = cents(subtotal),
    eligibleTotal = cents(eligible);
  if (value === null || minimum === null || total < cents(minimum) || eligibleTotal === 0)
    throw new DomainError("Transaksi tidak memenuhi syarat voucher.", 422);
  let discount: number;
  if (type === "PERCENTAGE" && value <= 100)
    discount = Math.floor((eligibleTotal * cents(value)) / 10000);
  else if (type === "FIXED_AMOUNT") discount = Math.min(eligibleTotal, cents(value));
  else throw new DomainError("Aturan diskon voucher tidak valid.", 409);
  return discount / 100;
}
export function csvCell(value: unknown) {
  const text = String(value ?? "");
  return `"${text.replace(/^[=+@\-\t\r]/, "'$&").replaceAll('"', '""')}"`;
}
export function jsonValue(this: Record<string, unknown>, key: string, value: unknown) {
  const original = this[key];
  if (typeof value === "bigint") return value.toString();
  if (key === "prices" && typeof value === "string") return treatmentPrices(value);
  if (key === "priceLabels" && typeof value === "string") return treatmentPriceLabels(value);
  if (original instanceof Date) {
    const iso = original.toISOString();
    if (
      [
        "birthDate",
        "memberSince",
        "memberUntil",
        "payDate",
        "nextDueDate",
        "startDate",
        "endDate",
      ].includes(key) ||
      (key === "date" && !("actualPrice" in this))
    )
      return iso.slice(0, 10);
    return iso.replace(/Z$/, "+07:00");
  }
  return value;
}
