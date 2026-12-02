export class DomainError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export type Actor = { id: bigint; role: "OWNER" };
/** SCRUM-19 R-02: komisi paket flat 10% (asumsi kerja, sama dengan frontend kasir). */
export const PACKAGE_COMMISSION_PERCENT = 10;
export const operations = ["OWNER"];
export function allow(actor: Actor | null, roles: readonly string[]) {
  if (!actor) throw new DomainError("Silakan masuk terlebih dahulu.", 401);
  if (!roles.includes(actor.role)) throw new DomainError("Anda tidak memiliki akses.", 403);
  return actor;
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
  throw new DomainError("Pilih harga sesuai tarif treatment.", 422);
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
  if (original instanceof Date) {
    const iso = original.toISOString();
    if (
      ["birthDate", "payDate", "nextDueDate", "startDate", "endDate"].includes(key) ||
      (key === "date" && !("actualPrice" in this))
    )
      return iso.slice(0, 10);
    return iso.replace(/Z$/, "+07:00");
  }
  return value;
}
