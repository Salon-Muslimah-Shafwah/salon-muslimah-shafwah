import type { Customer, Id } from "@/types/api";
import type { MenuItem } from "./pricing";
import { estimateVoucherDiscount, type AppliedVoucher, type VoucherEstimate } from "./voucher";

export const visitSources = [
  "Walk-in",
  "Reservasi WhatsApp",
  "Reservasi Google Maps",
  "Formulir Web",
] as const;
export type VisitSource = (typeof visitSources)[number];

export interface CartLine {
  key: string;
  item: MenuItem;
  /** null bila nominal Rentang belum diisi. */
  price: number | null;
  /** Stylist pelaksana item ini (staff.id). Satu struk bisa berisi beberapa stylist (R-03). */
  staffId: Id | null;
}

/** Reservasi yang sedang dilayani ("Mulai Transaksi"); ditandai Selesai saat transaksi tersimpan. */
export interface CartAppointment {
  id: Id;
  code: string;
  customerName: string;
  time: string;
}

export interface CartState {
  lines: CartLine[];
  customer: Customer | null;
  source: VisitSource;
  /** Voucher member yang dipakai (mis. voucher ulang tahun). */
  voucher: AppliedVoucher | null;
  appointment: CartAppointment | null;
}

export type CartAction =
  | { type: "add"; item: MenuItem; price: number | null; staffId: Id | null }
  | { type: "remove"; key: string }
  | { type: "setPrice"; key: string; price: number | null }
  | { type: "setStaff"; key: string; staffId: Id }
  | { type: "setCustomer"; customer: Customer | null }
  /** Pelanggan awal (Pelanggan Umum): hanya dipasang bila belum ada pelanggan terpilih. */
  | { type: "fallbackCustomer"; customer: Customer }
  | {
      type: "loadAppointment";
      appointment: CartAppointment;
      lines: Omit<CartLine, "key">[];
      source: VisitSource;
    }
  | { type: "detachAppointment" }
  | { type: "setSource"; source: VisitSource }
  | { type: "clear" }
  | { type: "reset"; customer: Customer | null }
  | { type: "applyVoucher"; voucher: AppliedVoucher }
  | { type: "removeVoucher" };

export const emptyCart: CartState = {
  lines: [],
  customer: null,
  source: "Walk-in",
  voucher: null,
  appointment: null,
};

let sequence = 0;
/** Kunci baris baru; unik selama halaman terbuka. */
export function lineKey() {
  sequence += 1;
  return `line-${sequence}`;
}

export function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case "add":
      return {
        ...state,
        lines: [
          ...state.lines,
          {
            key: lineKey(),
            item: action.item,
            price: action.price,
            staffId: action.staffId,
          },
        ],
      };
    case "remove":
      return { ...state, lines: state.lines.filter((line) => line.key !== action.key) };
    case "setPrice":
      return {
        ...state,
        lines: state.lines.map((line) =>
          line.key === action.key ? { ...line, price: action.price } : line,
        ),
      };
    case "setStaff":
      return {
        ...state,
        lines: state.lines.map((line) =>
          line.key === action.key ? { ...line, staffId: action.staffId } : line,
        ),
      };
    case "setCustomer":
      // Voucher milik pelanggan sebelumnya tidak boleh terbawa.
      return {
        ...state,
        customer: action.customer,
        voucher: action.customer?.id === state.customer?.id ? state.voucher : null,
      };
    case "fallbackCustomer":
      return state.customer ? state : { ...state, customer: action.customer };
    case "loadAppointment":
      return {
        ...state,
        appointment: action.appointment,
        source: action.source,
        lines: action.lines.map((line) => ({ ...line, key: lineKey() })),
      };
    case "detachAppointment":
      return { ...state, appointment: null };
    case "setSource":
      return { ...state, source: action.source };
    case "clear":
      return { ...state, lines: [] };
    case "reset":
      return { ...emptyCart, customer: action.customer };
    case "applyVoucher":
      return { ...state, voucher: action.voucher };
    case "removeVoucher":
      return { ...state, voucher: null };
  }
}

/** Estimasi di layar. Total final, voucher dan diskon dihitung ulang oleh server saat transaksi. */
export function cartSubtotal(lines: CartLine[]) {
  return lines.reduce((sum, line) => sum + (line.price ?? 0), 0);
}

export interface CartTotals {
  subtotal: number;
  /** Diskon voucher (estimasi); 0 bila voucher tidak dipakai atau tidak memenuhi syarat. */
  discount: number;
  total: number;
  voucherEstimate: VoucherEstimate | null;
}

/** Subtotal, estimasi diskon voucher dan total yang ditampilkan di keranjang & dialog bayar. */
export function cartTotals(cart: Pick<CartState, "lines" | "voucher">): CartTotals {
  const subtotal = cartSubtotal(cart.lines);
  const voucherEstimate = cart.voucher ? estimateVoucherDiscount(cart.lines, cart.voucher) : null;
  const discount = voucherEstimate?.ok ? voucherEstimate.discount : 0;
  return { subtotal, discount, total: subtotal - discount, voucherEstimate };
}
