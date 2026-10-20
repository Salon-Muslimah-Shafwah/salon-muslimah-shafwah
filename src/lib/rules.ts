export class DomainError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export const operations = ["OWNER", "ADMIN", "CASHIER"];
export const therapists = ["STAFF", "THERAPIST"];
export type Actor = {
  id: string;
  role: string;
  customerId?: string | null;
  staffId?: string | null;
};

export function allow(actor: Actor | null, roles: readonly string[]) {
  if (!actor) throw new DomainError("Silakan masuk terlebih dahulu.", 401);
  if (!roles.includes(actor.role)) throw new DomainError("Anda tidak memiliki akses.", 403);
  return actor;
}

export function owns(actor: Actor, customerId: string) {
  if (!operations.includes(actor.role) && actor.customerId !== customerId)
    throw new DomainError("Anda tidak memiliki akses ke pelanggan ini.", 403);
}

export function jakartaParts(instant: Date) {
  if (!Number.isFinite(instant.getTime())) throw new DomainError("Tanggal tidak valid.");
  const local = new Date(instant.getTime() + 7 * 3600_000);
  return {
    day: local.toISOString().slice(0, 10),
    weekday: local.getUTCDay(),
    minute: local.getUTCHours() * 60 + local.getUTCMinutes(),
  };
}

export function withinHours(
  startsAt: Date,
  endsAt: Date,
  hours: { opens: number; closes: number; closed?: boolean } | null,
) {
  const start = jakartaParts(startsAt),
    end = jakartaParts(endsAt);
  if (
    !hours ||
    hours.closed ||
    start.day !== end.day ||
    start.minute < hours.opens ||
    end.minute > hours.closes ||
    endsAt <= startsAt
  )
    throw new DomainError("Jadwal berada di luar jam kerja.");
}

export function overlap(start: Date, end: Date, otherStart: Date, otherEnd: Date) {
  return start < otherEnd && end > otherStart;
}

export function canCancel(startsAt: Date, hours: number, now = new Date()) {
  if (startsAt.getTime() - now.getTime() < hours * 3600_000)
    throw new DomainError(`Pembatalan paling lambat ${hours} jam sebelum perawatan.`);
}

export function transition(from: string, to: string) {
  const transitions: Record<string, string[]> = {
    PENDING: ["CONFIRMED", "CANCELLED"],
    CONFIRMED: ["IN_PROGRESS", "CANCELLED", "NO_SHOW"],
    IN_PROGRESS: ["COMPLETED"],
    COMPLETED: [],
    CANCELLED: [],
    NO_SHOW: [],
  };
  if (!transitions[from]?.includes(to))
    throw new DomainError("Perubahan status reservasi tidak diizinkan.");
}

function integer(value: number, min = 0, max = 2_000_000_000) {
  if (!Number.isSafeInteger(value) || value < min || value > max)
    throw new DomainError("Nilai uang atau jumlah tidak valid.");
}

export function priceSale(
  lines: { unitPrice: number; quantity: number }[],
  discountBps: number,
  taxBps: number,
  redeemedPoints: number,
  pointValue: number,
  earnPerRupiah: number,
) {
  integer(discountBps, 0, 10000);
  integer(taxBps, 0, 10000);
  integer(redeemedPoints);
  integer(pointValue, 1);
  integer(earnPerRupiah, 1);
  if (!lines.length) throw new DomainError("Keranjang belum berisi item.");
  const subtotal = lines.reduce((sum, item) => {
    integer(item.unitPrice);
    integer(item.quantity, 1, 100);
    return sum + item.unitPrice * item.quantity;
  }, 0);
  integer(subtotal);
  const membershipDiscount = Math.floor((subtotal * discountBps) / 10000);
  const redemption = redeemedPoints * pointValue;
  integer(redemption);
  if (redemption > subtotal - membershipDiscount)
    throw new DomainError("Poin melebihi nilai belanja.");
  const discount = membershipDiscount + redemption;
  const taxable = subtotal - discount;
  const tax = Math.floor((taxable * taxBps) / 10000);
  const total = taxable + tax;
  integer(total);
  return { subtotal, discount, tax, total, earnedPoints: Math.floor(taxable / earnPerRupiah) };
}

export function csvCell(value: unknown) {
  const text = String(value ?? "");
  return `"${text.replace(/^[=+@\-\t\r]/, "'$&").replaceAll('"', '""')}"`;
}

export function allocateLineTotals<T extends { unitPrice: number; quantity: number }>(
  lines: T[],
  discount: number,
  tax: number,
) {
  const subtotal = lines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0);
  let grossSoFar = 0;
  let discountSoFar = 0;
  let taxSoFar = 0;
  return lines.map((line) => {
    const gross = line.unitPrice * line.quantity;
    grossSoFar += gross;
    const cumulativeDiscount = subtotal
      ? Number((BigInt(grossSoFar) * BigInt(discount)) / BigInt(subtotal))
      : 0;
    const lineDiscount = cumulativeDiscount - discountSoFar;
    const taxableSoFar = grossSoFar - cumulativeDiscount;
    const cumulativeTax =
      subtotal > discount
        ? Number((BigInt(taxableSoFar) * BigInt(tax)) / BigInt(subtotal - discount))
        : 0;
    const lineTax = cumulativeTax - taxSoFar;
    discountSoFar = cumulativeDiscount;
    taxSoFar = cumulativeTax;
    return { ...line, discount: lineDiscount, tax: lineTax, total: gross - lineDiscount + lineTax };
  });
}
