import type { PaymentMethod, SaleInput } from "@/types/api";
import { cartTotals, type CartState } from "./cart";

export const paymentMethods: { value: PaymentMethod; label: string }[] = [
  { value: "CASH", label: "Tunai" },
  { value: "QRIS", label: "QRIS" },
  { value: "TRANSFER", label: "Transfer" },
];

export function paymentLabel(method: PaymentMethod) {
  return paymentMethods.find((item) => item.value === method)?.label ?? method;
}

export { newUuid as newRequestKey } from "@/lib/uuid";

/**
 * Susun payload POST /sales. Harga final tetap dihitung server; `price` selalu dikirim supaya
 * transaksi ditolak bila harga di Menu & Harga berubah setelah kasir memuat katalog.
 */
export function buildSalePayload(
  cart: CartState,
  method: PaymentMethod,
  verified: boolean,
  requestKey: string,
): SaleInput {
  if (!cart.customer) throw new Error("Pelanggan belum dipilih.");
  const lines = cart.lines.map((line) => {
    if (!line.staffId || line.price === null) throw new Error("Item belum lengkap.");
    return line.item.type === "SINGLE"
      ? {
          treatmentType: "SINGLE" as const,
          treatmentId: line.item.refId,
          employeeId: line.staffId,
          price: line.price,
        }
      : {
          treatmentType: "PACKAGE" as const,
          treatmentPackageId: line.item.refId,
          employeeId: line.staffId,
          price: line.price,
        };
  });
  if (!lines.length) throw new Error("Pesanan kosong.");
  // Voucher hanya dikirim bila memenuhi syarat; kalau tidak, server menolak transaksi (422).
  const voucherId =
    cart.voucher && cartTotals(cart).voucherEstimate?.ok ? cart.voucher.id : undefined;
  return {
    requestKey,
    customerId: cart.customer.id,
    // Header transaksi menyimpan staf utama: stylist item pertama.
    employeeId: lines[0].employeeId,
    paymentMethod: method,
    verified: method === "CASH" ? false : verified,
    notes: `Sumber: ${cart.source}`,
    ...(voucherId ? { voucherId } : {}),
    ...(cart.appointment ? { appointmentId: cart.appointment.id } : {}),
    items: lines,
  };
}

/**
 * Empat pilihan uang cepat: uang pas, lalu pecahan yang biasa dibayarkan
 * (pembulatan ke atas Rp 10.000 untuk tagihan kecil, Rp 50.000 dan Rp 100.000).
 */
export function quickAmounts(total: number) {
  const next = (step: number) => {
    const rounded = Math.ceil(total / step) * step;
    return rounded === total ? rounded + step : rounded;
  };
  const steps = total < 100_000 ? [10_000, 50_000, 100_000] : [50_000, 100_000];
  const amounts = new Set([total, ...steps.map(next), next(100_000) + 100_000]);
  for (let fill = next(50_000); amounts.size < 4; fill += 50_000) amounts.add(fill);
  return [...amounts].sort((a, b) => a - b).slice(0, 4);
}

export function changeDue(total: number, received: number | null) {
  return received === null ? null : received - total;
}
