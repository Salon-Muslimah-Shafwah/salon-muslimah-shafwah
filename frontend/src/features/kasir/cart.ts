import type { Customer, Id } from "@/types/api";
import type { MenuItem } from "./pricing";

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

export interface CartState {
  lines: CartLine[];
  customer: Customer | null;
  source: VisitSource;
}

export type CartAction =
  | { type: "add"; item: MenuItem; price: number | null; staffId: Id | null }
  | { type: "remove"; key: string }
  | { type: "setPrice"; key: string; price: number | null }
  | { type: "setStaff"; key: string; staffId: Id }
  | { type: "setCustomer"; customer: Customer | null }
  | { type: "setSource"; source: VisitSource }
  | { type: "clear" }
  | { type: "reset"; customer: Customer | null };

export const emptyCart: CartState = { lines: [], customer: null, source: "Walk-in" };

let sequence = 0;

export function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case "add":
      sequence += 1;
      return {
        ...state,
        lines: [
          ...state.lines,
          {
            key: `line-${sequence}`,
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
      return { ...state, customer: action.customer };
    case "setSource":
      return { ...state, source: action.source };
    case "clear":
      return { ...state, lines: [] };
    case "reset":
      return { ...emptyCart, customer: action.customer };
  }
}

/** Estimasi di layar. Total final, voucher dan diskon dihitung ulang oleh server saat transaksi. */
export function cartSubtotal(lines: CartLine[]) {
  return lines.reduce((sum, line) => sum + (line.price ?? 0), 0);
}
