import type { Sale } from "@/types/api";
import { paymentLabel } from "./payment";

/** Kertas thermal 58mm memuat 32 karakter monospace per baris. */
export const RECEIPT_WIDTH = 32;

export const receiptAmount = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });
export const divider = "-".repeat(RECEIPT_WIDTH);

export function center(text: string) {
  const clipped = text.slice(0, RECEIPT_WIDTH);
  return " ".repeat(Math.floor((RECEIPT_WIDTH - clipped.length) / 2)) + clipped;
}

/** Teks kiri dan nominal rata kanan dalam satu baris. */
export function row(left: string, right: string) {
  const room = RECEIPT_WIDTH - right.length - 1;
  const clipped = left.length > room ? left.slice(0, room) : left;
  return clipped + " ".repeat(RECEIPT_WIDTH - clipped.length - right.length) + right;
}

export function wrap(text: string, width: number) {
  const lines: string[] = [];
  let current = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    for (let piece = word; piece; piece = piece.slice(width)) {
      const chunk = piece.slice(0, width);
      if (!current) current = chunk;
      else if (current.length + 1 + chunk.length <= width) current += ` ${chunk}`;
      else {
        lines.push(current);
        current = chunk;
      }
    }
  }
  if (current) lines.push(current);
  return lines.length ? lines : [""];
}

/** Tanggal dan jam dari string `date` backend (jam dinding WIB, offset +07:00). */
export function saleDateParts(date: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(date);
  if (!match) return { ymd: "00000000", date: "-", time: "-" };
  const [, y, m, d, hh, mm] = match;
  return { ymd: `${y}${m}${d}`, date: `${d}/${m}/${y}`, time: `${hh}.${mm}` };
}

/** Nomor struk tampilan: TRX-YYYYMMDD-<id>. Backend belum punya kolom nomor struk. */
export function receiptNumber(sale: Pick<Sale, "id" | "date">) {
  return `TRX-${saleDateParts(sale.date).ymd}-${sale.id.padStart(4, "0")}`;
}

export interface ReceiptExtras {
  /** Uang diterima (khusus tunai). Tidak disimpan backend. */
  received: number | null;
  cashier: string;
}

export function buildReceiptLines(sale: Sale, { received, cashier }: ReceiptExtras) {
  const { date, time } = saleDateParts(sale.date);
  const subtotal = sale.items.reduce((sum, item) => sum + item.price, 0);
  const lines = [
    center("SALON MUSLIMAH SHAFWAH"),
    center("Bojonggede - Bogor"),
    divider,
    row(`No  : ${receiptNumber(sale)}`, ""),
    row(`Tgl : ${date} ${time}`, ""),
    row(`Plg : ${sale.customer.name}`, ""),
    row(`Ksr : ${cashier}`, ""),
    divider,
  ];
  for (const item of sale.items) {
    const title = item.package?.title ?? item.treatment?.title ?? "Menu";
    const price = receiptAmount.format(item.price);
    const [first, ...rest] = wrap(title, RECEIPT_WIDTH - price.length - 1);
    lines.push(row(first, price), ...rest);
    lines.push(row(`  Stylist: ${item.staff?.name ?? "-"}`, ""));
  }
  lines.push(divider, row("Subtotal", receiptAmount.format(subtotal)));
  if (sale.voucherDiscountAmount > 0) {
    // Kode voucher dari server berupa UUID; struk memakai nama voucher.
    const name = sale.usedVouchers[0]?.snapshotName ?? "Voucher";
    lines.push(row(name, `-${receiptAmount.format(sale.voucherDiscountAmount)}`));
  }
  lines.push(row("TOTAL", receiptAmount.format(sale.actualPrice)));
  if (sale.paymentMethod === "CASH" && received !== null) {
    lines.push(row("Tunai", receiptAmount.format(received)));
    lines.push(row("Kembali", receiptAmount.format(Math.max(0, received - sale.actualPrice))));
  } else {
    lines.push(row("Bayar", paymentLabel(sale.paymentMethod)));
  }
  lines.push(divider, center("Terima kasih atas kunjungannya"));
  return lines.map((line) => line.trimEnd());
}
