import {
  center,
  divider,
  receiptAmount,
  row,
  saleDateParts,
  wrap,
  RECEIPT_WIDTH,
} from "@/features/kasir/receipt";
import type {
  CashClosing,
  CashClosingInput,
  ClosingDay,
  ClosingMethod,
  ClosingStatus,
  Denominations,
  OpeningCashMode,
} from "@/types/api";

export const STATUS_LABEL: Record<ClosingStatus, string> = {
  MATCH: "Sesuai",
  SURPLUS: "Lebih",
  DEFICIT: "Kurang",
};

export const STATUS_BADGE = {
  MATCH: "success",
  SURPLUS: "info",
  DEFICIT: "danger",
} as const satisfies Record<ClosingStatus, string>;

export const METHOD_LABEL: Record<ClosingMethod, string> = {
  CASH: "Tunai",
  QRIS: "QRIS",
  TRANSFER: "Transfer",
};

export const METHODS: ClosingMethod[] = ["CASH", "QRIS", "TRANSFER"];

/** Pecahan uang kertas untuk "Bantu hitung pecahan"; koin dijumlah sebagai satu nominal. */
export const DENOMINATIONS = [100000, 50000, 20000, 10000, 5000, 2000, 1000] as const;

export interface ClosingDraft {
  openingMode: OpeningCashMode;
  openingCash: number | null;
  cashOut: number | null;
  cashOutNote: string;
  actualCash: number | null;
  /** Bantu hitung pecahan aktif: uang di laci = jumlah pecahan. */
  useCounter: boolean;
  counts: Record<string, number>;
  coins: number | null;
  qrisChecked: boolean;
  transferChecked: boolean;
  notes: string;
}

export type DraftField = "openingCash" | "cashOutNote" | "cashOut" | "actualCash" | "notes";
export type DraftErrors = Partial<Record<DraftField, string>>;
/** Urutan field untuk menggulir ke galat pertama. */
export const FIELD_ORDER: DraftField[] = [
  "openingCash",
  "cashOut",
  "cashOutNote",
  "actualCash",
  "notes",
];

export function emptyDraft(openingMode: OpeningCashMode): ClosingDraft {
  return {
    openingMode,
    openingCash: null,
    cashOut: null,
    cashOutNote: "",
    actualCash: null,
    useCounter: false,
    counts: {},
    coins: null,
    qrisChecked: false,
    transferChecked: false,
    notes: "",
  };
}

/** Isian awal saat Koreksi: nilai tutup kasir yang tersimpan. */
export function draftFromClosing(closing: CashClosing): ClosingDraft {
  return {
    openingMode: closing.openingCashSource,
    openingCash: closing.openingCash,
    cashOut: closing.cashOut || null,
    cashOutNote: closing.cashOutNote ?? "",
    actualCash: closing.actualCash,
    useCounter: !!closing.denominations,
    counts: Object.fromEntries(
      Object.entries(closing.denominations?.counts ?? {}).map(([key, count]) => [key, count ?? 0]),
    ),
    coins: closing.denominations?.coins || null,
    qrisChecked: closing.qrisChecked,
    transferChecked: closing.transferChecked,
    notes: closing.notes ?? "",
  };
}

/** Rupiah ke sen supaya penjumlahan tidak terkena galat pecahan desimal. */
function cents(value: number) {
  return Math.round(value * 100);
}

export function denominationTotal(counts: Record<string, number>, coins: number | null) {
  const notes = DENOMINATIONS.reduce((sum, value) => sum + value * (counts[value] ?? 0), 0);
  return (cents(notes) + cents(coins ?? 0)) / 100;
}

/** Uang di laci: dari pecahan bila "Bantu hitung" aktif, selain itu dari input. */
export function countedCash(draft: ClosingDraft) {
  return draft.useCounter ? denominationTotal(draft.counts, draft.coins) : draft.actualCash;
}

export function openingAmount(draft: ClosingDraft, lastOpening: ClosingDay["lastOpening"]) {
  return draft.openingMode === "AUTO" ? (lastOpening?.amount ?? null) : draft.openingCash;
}

/** Kas seharusnya = modal awal + penjualan tunai − kas keluar (estimasi; server menghitung ulang). */
export function expectedCash(
  draft: ClosingDraft,
  cashSales: number,
  lastOpening: ClosingDay["lastOpening"],
) {
  const opening = openingAmount(draft, lastOpening);
  if (opening === null) return null;
  return (cents(opening) + cents(cashSales) - cents(draft.cashOut ?? 0)) / 100;
}

export function cashDifference(actual: number | null, expected: number | null) {
  if (actual === null || expected === null) return null;
  return (cents(actual) - cents(expected)) / 100;
}

export function statusOf(difference: number): ClosingStatus {
  return difference === 0 ? "MATCH" : difference > 0 ? "SURPLUS" : "DEFICIT";
}

/** "− Rp 5.000", "+ Rp 10.000", "Rp 0". */
export function signedRupiah(value: number) {
  const text = `Rp ${receiptAmount.format(Math.abs(value))}`;
  return value === 0 ? text : `${value > 0 ? "+" : "−"} ${text}`;
}

/** Metode non-tunai yang ada transaksinya tapi belum dicentang "sudah dicocokkan". */
export function uncheckedMethods(draft: ClosingDraft, sales: ClosingDay["sales"]) {
  const pending: string[] = [];
  if (sales.QRIS.count > 0 && !draft.qrisChecked) pending.push("QRIS");
  if (sales.TRANSFER.count > 0 && !draft.transferChecked) pending.push("Transfer");
  return pending;
}

export function closingInput(
  draft: ClosingDraft,
  { cashSales, lastOpening }: { cashSales: number; lastOpening: ClosingDay["lastOpening"] },
): { ok: true; input: CashClosingInput } | { ok: false; errors: DraftErrors } {
  const errors: DraftErrors = {};
  if (draft.openingMode === "MANUAL" && draft.openingCash === null)
    errors.openingCash = "Isi modal awal.";
  if (draft.openingMode === "AUTO" && !lastOpening)
    errors.openingCash = "Belum ada tutup kasir sebelumnya. Pilih Manual.";
  const cashOut = draft.cashOut ?? 0;
  const cashOutNote = draft.cashOutNote.trim();
  if (cashOut > 0 && !cashOutNote) errors.cashOutNote = "Isi keterangan kas keluar.";
  const actual = countedCash(draft);
  if (actual === null) errors.actualCash = "Isi jumlah uang di laci.";
  const expected = expectedCash(draft, cashSales, lastOpening);
  if (expected !== null && expected < 0)
    errors.cashOut = "Kas keluar melebihi modal awal ditambah penjualan tunai.";
  const difference = cashDifference(actual, expected);
  const notes = draft.notes.trim();
  if (difference !== null && difference !== 0 && !notes) errors.notes = "Isi catatan selisih.";
  if (Object.keys(errors).length || actual === null) return { ok: false, errors };
  const denominations: Denominations | null = draft.useCounter
    ? {
        counts: Object.fromEntries(
          DENOMINATIONS.filter((value) => (draft.counts[value] ?? 0) > 0).map((value) => [
            String(value),
            draft.counts[value],
          ]),
        ),
        coins: draft.coins ?? 0,
      }
    : null;
  return {
    ok: true,
    input: {
      openingCashMode: draft.openingMode,
      openingCash: draft.openingMode === "MANUAL" ? draft.openingCash : null,
      cashOut,
      cashOutNote: cashOut > 0 ? cashOutNote : null,
      actualCash: actual,
      denominations,
      qrisChecked: draft.qrisChecked,
      transferChecked: draft.transferChecked,
      notes: notes || null,
    },
  };
}

/** Isian form disimpan per tanggal di perangkat ini (pengganti tombol "Simpan Draf"). */
export function draftKey(date: string) {
  return `shafwah.tutup-kasir.${date}`;
}

/** Jam "17.05" dari timestamp backend (+07:00). */
export function closingTime(timestamp: string) {
  return saleDateParts(timestamp).time;
}

/** Laporan tutup kasir untuk printer thermal 58mm (32 karakter per baris). */
export function closingReportLines(closing: CashClosing) {
  const created = saleDateParts(closing.createdAt);
  const [y, m, d] = closing.date.split("-");
  const money = (value: number) => receiptAmount.format(value);
  const corrected = closing.updatedAt.slice(0, 16) !== closing.createdAt.slice(0, 16);
  const lines = [
    center("SALON MUSLIMAH SHAFWAH"),
    center("LAPORAN TUTUP KASIR"),
    divider,
    row(`Tgl   : ${d}/${m}/${y}`, ""),
    row(
      `Tutup : ${created.time}${corrected ? ` (koreksi ${closingTime(closing.updatedAt)})` : ""}`,
      "",
    ),
    row(`Kasir : ${closing.cashierName ?? "-"}`, ""),
    divider,
  ];
  let count = 0;
  let total = 0;
  for (const method of METHODS) {
    const sales = closing.sales[method];
    count += sales.count;
    total += sales.total;
    lines.push(row(`${METHOD_LABEL[method].padEnd(9)}${sales.count} trx`, money(sales.total)));
  }
  lines.push(row(`${"TOTAL".padEnd(9)}${count} trx`, money(total)), divider);
  lines.push(
    row(
      `Modal awal${closing.openingCashSource === "AUTO" ? " (oto)" : ""}`,
      money(closing.openingCash),
    ),
    row("Penjualan tunai", money(closing.cashSales)),
  );
  if (closing.cashOut > 0) {
    lines.push(row("Kas keluar", `-${money(closing.cashOut)}`));
    for (const line of wrap(closing.cashOutNote ?? "", RECEIPT_WIDTH - 2)) lines.push(`  ${line}`);
  }
  lines.push(
    row("Kas seharusnya", money(closing.expectedCash)),
    row("Uang di laci", money(closing.actualCash)),
    row(
      "Selisih",
      closing.difference === 0
        ? "0"
        : `${closing.difference > 0 ? "+" : "-"}${money(Math.abs(closing.difference))}`,
    ),
    row("Status", STATUS_LABEL[closing.status]),
  );
  if (closing.notes) {
    lines.push("Catatan:");
    for (const line of wrap(closing.notes, RECEIPT_WIDTH - 2)) lines.push(`  ${line}`);
  }
  lines.push(divider);
  if (closing.sales.QRIS.count)
    lines.push(row("QRIS dicocokkan", closing.qrisChecked ? "Ya" : "Belum"));
  if (closing.sales.TRANSFER.count)
    lines.push(row("Transfer dicocokkan", closing.transferChecked ? "Ya" : "Belum"));
  lines.push("", "", center("Paraf kasir      Paraf Owner"));
  return lines.map((line) => line.trimEnd());
}
