import { formatRupiah } from "@/lib/format";
import type { DiscountType, Id, MemberVoucher } from "@/types/api";
import type { CartLine } from "./cart";

/** Template voucher ulang tahun dikenali dari namanya (backend belum punya penanda jenis). */
export const BIRTHDAY_TEMPLATE_NAME = "Voucher Ulang Tahun";

/** Snapshot aturan voucher yang dipakai di keranjang. */
export interface AppliedVoucher {
  id: Id;
  name: string;
  code: string;
  discountType: DiscountType;
  discountValue: number;
  minimumTransaction: number;
  /** true: semua menu kecuali yang tercantum di bawah; false: hanya yang tercantum. */
  appliesToAll: boolean;
  treatmentIds: Id[];
  packageIds: Id[];
  expiresAt: string;
}

export function toAppliedVoucher(voucher: MemberVoucher): AppliedVoucher | null {
  const { snapshotDiscountType: type, snapshotDiscountValue: value, snapshotMinTrx: min } = voucher;
  if (!type || value === null || min === null) return null;
  return {
    id: voucher.id,
    name: voucher.snapshotName ?? "Voucher",
    code: voucher.code,
    discountType: type,
    discountValue: value,
    minimumTransaction: min,
    appliesToAll: voucher.snapshotAppliesToAll ?? false,
    treatmentIds: voucher.treatments.map((t) => t.treatmentId),
    packageIds: voucher.packages.map((p) => p.treatmentPackageId),
    expiresAt: voucher.expiresAt,
  };
}

/**
 * Hari terakhir voucher bisa dipakai. `expiresAt` adalah saat voucher tidak berlaku lagi
 * (voucher ulang tahun: pukul 00.00 sesudah hari terakhir), jadi mundur 1 milidetik.
 */
export function voucherLastDay(expiresAt: string) {
  return new Date(Date.parse(expiresAt) - 1).toISOString();
}

/** Kode dari server berupa UUID; tampilkan 8 karakter pertama. */
export function shortVoucherCode(code: string) {
  return code.replace(/-/g, "").slice(0, 8).toUpperCase();
}

export function voucherValueLabel(voucher: Pick<AppliedVoucher, "discountType" | "discountValue">) {
  return voucher.discountType === "PERCENTAGE"
    ? `${voucher.discountValue}%`
    : formatRupiah(voucher.discountValue);
}

/** Sama dengan `voucherCovers` di backend/src/lib/rules.ts. */
export function voucherCovers(
  voucher: Pick<AppliedVoucher, "appliesToAll" | "treatmentIds" | "packageIds">,
  item: Pick<CartLine["item"], "type" | "refId">,
) {
  const ids = item.type === "SINGLE" ? voucher.treatmentIds : voucher.packageIds;
  return voucher.appliesToAll !== ids.includes(item.refId);
}

export type VoucherEstimate =
  { ok: true; discount: number } | { ok: false; reason: string; minimumMissing: boolean };

const cents = (value: number) => Math.round(value * 100);

/**
 * Estimasi diskon dengan rumus yang sama seperti `voucherDiscount` di
 * backend/src/lib/rules.ts. Server tetap menghitung ulang saat transaksi disimpan.
 */
export function estimateVoucherDiscount(
  lines: CartLine[],
  voucher: AppliedVoucher,
): VoucherEstimate {
  const subtotal = lines.reduce((sum, line) => sum + cents(line.price ?? 0), 0);
  const eligible = lines
    .filter((line) => voucherCovers(voucher, line.item))
    .reduce((sum, line) => sum + cents(line.price ?? 0), 0);
  if (subtotal < cents(voucher.minimumTransaction))
    return {
      ok: false,
      minimumMissing: true,
      reason: `Belum memenuhi minimal transaksi ${formatRupiah(voucher.minimumTransaction)} (saat ini ${formatRupiah(subtotal / 100)}).`,
    };
  if (eligible === 0)
    return {
      ok: false,
      minimumMissing: false,
      reason: "Belum ada menu di pesanan yang berlaku untuk voucher ini.",
    };
  const discount =
    voucher.discountType === "PERCENTAGE"
      ? Math.floor((eligible * cents(voucher.discountValue)) / 10000)
      : Math.min(eligible, cents(voucher.discountValue));
  return { ok: true, discount: discount / 100 };
}
