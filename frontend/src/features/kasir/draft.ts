import type { Id } from "@/types/api";
import { lineKey, type CartLine, type CartState } from "./cart";
import { defaultPrice, priceError, type MenuItem } from "./pricing";

/**
 * Pesanan yang belum dibayar disimpan di tab ini (sessionStorage), supaya tidak hilang saat halaman
 * dimuat ulang, pindah menu, atau sesi habis di tengah transaksi. `requestKey` ikut disimpan: kalau
 * pembayaran sebenarnya sudah masuk sebelum koneksi putus, server tidak mencatatnya dua kali.
 */
const STORAGE_KEY = "shafwah.pesanan";
export const DRAFT_MAX_AGE = 12 * 3600 * 1000;

export interface CartDraft {
  cart: CartState;
  requestKey: string;
}

export function serializeDraft(cart: CartState, requestKey: string, now: number) {
  return JSON.stringify({ cart, requestKey, savedAt: now });
}

export function parseDraft(raw: string | null, now: number): CartDraft | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<CartDraft> & { savedAt?: number };
    if (!value.cart?.lines?.length || !value.requestKey || !value.savedAt) return null;
    if (now - value.savedAt > DRAFT_MAX_AGE) return null;
    return { cart: value.cart, requestKey: value.requestKey };
  } catch {
    return null;
  }
}

/** Cocokkan draf dengan katalog terbaru: harga bisa berubah, menu dan stylist bisa dinonaktifkan. */
export function restoreDraft(draft: CartDraft, menu: MenuItem[], staffIds: ReadonlySet<Id>) {
  const removed: string[] = [];
  const repriced: string[] = [];
  const lines: CartLine[] = [];
  for (const line of draft.cart.lines) {
    const item = menu.find((entry) => entry.key === line.item.key);
    if (!item) {
      removed.push(line.item.title);
      continue;
    }
    const stillValid = priceError(item, line.price) === null;
    if (!stillValid && line.price !== null) repriced.push(item.title);
    lines.push({
      key: lineKey(),
      item,
      price: stillValid ? line.price : defaultPrice(item),
      staffId: line.staffId && staffIds.has(line.staffId) ? line.staffId : null,
    });
  }
  return { cart: { ...draft.cart, lines } satisfies CartState, removed, repriced };
}

// sessionStorage bisa diblokir (mode privat tertentu); kasir tetap jalan tanpa draf.
export function readDraft() {
  try {
    return parseDraft(sessionStorage.getItem(STORAGE_KEY), Date.now());
  } catch {
    return null;
  }
}

export function writeDraft(cart: CartState, requestKey: string) {
  try {
    sessionStorage.setItem(STORAGE_KEY, serializeDraft(cart, requestKey, Date.now()));
  } catch {
    // Diabaikan: lihat catatan di atas.
  }
}

export function clearDraft() {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Diabaikan: lihat catatan di atas.
  }
}
