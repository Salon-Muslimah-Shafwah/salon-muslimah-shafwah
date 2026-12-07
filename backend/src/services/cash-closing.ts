import { Prisma, type CashReconciliation } from "@prisma/client";
import type { z } from "zod";
import { db } from "../db.js";
import {
  addDays,
  allow,
  CASH_CLOSING_BACKDAYS,
  cents,
  dateValue,
  DomainError,
  jakartaParts,
  operations,
  wallTime,
  type Actor,
} from "../lib/rules.js";
import type {
  cashClosingDaySchema,
  cashClosingSchema,
  cashClosingUpdateSchema,
} from "../lib/validation.js";
import { wall } from "./reports.js";

type Tx = Prisma.TransactionClient;
type Values = z.infer<typeof cashClosingUpdateSchema>;
type Method = "CASH" | "QRIS" | "TRANSFER";
type Totals = { count: number; total: number };

const METHODS: Method[] = ["CASH", "QRIS", "TRANSFER"];
const HISTORY_DAYS = 7;
/** Baris Tutup Kasir; baris lama dan POST /finance/reconciliations tidak punya modal awal. */
const CLOSING = { openingCash: { not: null } } satisfies Prisma.CashReconciliationWhereInput;

function today() {
  return jakartaParts(new Date()).day;
}

function nextDay(date: string) {
  return dateValue(addDays(date, 1));
}

/** Penjualan per metode bayar untuk satu tanggal WIB (nominal setelah voucher). */
async function daySales(tx: Tx | typeof db, date: string) {
  const rows = await tx.$queryRaw<{ method: string; count: number; total: number }[]>`
    SELECT payment_method AS method, COUNT(*)::int AS count, COALESCE(SUM(actual_price), 0)::float8 AS total
    FROM customer_transaction
    WHERE date >= ${wall(dateValue(date))} AND date < ${wall(nextDay(date))}
    GROUP BY payment_method`;
  const methods = Object.fromEntries(
    METHODS.map((method) => {
      const row = rows.find((r) => r.method === method);
      return [method, { count: row?.count ?? 0, total: row?.total ?? 0 }];
    }),
  ) as Record<Method, Totals>;
  return {
    ...methods,
    transactionCount: rows.reduce((sum, r) => sum + r.count, 0),
    total: rows.reduce((sum, r) => sum + r.total, 0),
  };
}
type DaySales = Awaited<ReturnType<typeof daySales>>;

function status(difference: number) {
  return difference === 0 ? "MATCH" : difference > 0 ? "SURPLUS" : "DEFICIT";
}

function present(row: CashReconciliation) {
  return {
    id: row.id,
    date: row.date,
    openingCash: row.openingCash!,
    openingCashSource: row.openingCashSource as "AUTO" | "MANUAL",
    cashSales: row.cashSales!,
    cashOut: row.cashOut!,
    cashOutNote: row.cashOutNote,
    expectedCash: row.expectedCash,
    actualCash: row.actualCash,
    difference: row.difference,
    status: row.status as "MATCH" | "SURPLUS" | "DEFICIT",
    notes: row.notes,
    sales: {
      CASH: { count: row.cashCount!, total: row.cashSales! },
      QRIS: { count: row.qrisCount!, total: row.qrisSales! },
      TRANSFER: { count: row.transferCount!, total: row.transferSales! },
    },
    qrisChecked: row.qrisChecked!,
    transferChecked: row.transferChecked!,
    denominations: row.denominations,
    cashierName: row.cashierName,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/** Tutup kasir terakhir sebelum `date`, sumber modal awal mode Otomatis. */
async function lastOpening(tx: Tx | typeof db, date: string) {
  const row = await tx.cashReconciliation.findFirst({
    where: { ...CLOSING, date: { lt: dateValue(date) } },
    orderBy: [{ date: "desc" }, { id: "desc" }],
    select: { openingCash: true, date: true },
  });
  return row ? { amount: row.openingCash!, date: row.date } : null;
}

/** Koreksi hanya di hari yang sama saat kasir ditutup (jam dinding WIB). */
function correctable(row: CashReconciliation) {
  return row.createdAt?.toISOString().slice(0, 10) === today();
}

export async function getClosingDay(actor: Actor, filters: z.infer<typeof cashClosingDaySchema>) {
  allow(actor, operations);
  const now = today();
  const date = filters.date ?? now;
  if (date > now) throw new DomainError("Tanggal belum tiba.", 422);
  const first = addDays(date, -(HISTORY_DAYS - 1));
  const [sales, row, opening, dailyRows, closings] = await Promise.all([
    daySales(db, date),
    db.cashReconciliation.findFirst({ where: { ...CLOSING, date: dateValue(date) } }),
    lastOpening(db, date),
    db.$queryRaw<{ date: string; count: number; total: number; cash: number }[]>`
      SELECT date::date::text AS date, COUNT(*)::int AS count, SUM(actual_price)::float8 AS total,
        COALESCE(SUM(actual_price) FILTER (WHERE payment_method = 'CASH'), 0)::float8 AS cash
      FROM customer_transaction
      WHERE date >= ${wall(dateValue(first))} AND date < ${wall(nextDay(date))}
      GROUP BY date::date`,
    db.cashReconciliation.findMany({
      where: { ...CLOSING, date: { gte: dateValue(first), lte: dateValue(date) } },
    }),
  ]);
  const history = Array.from({ length: HISTORY_DAYS }, (_, index) => {
    const day = addDays(date, -index);
    const daily = dailyRows.find((r) => r.date === day);
    const closing = closings.find((c) => c.date.toISOString().slice(0, 10) === day);
    return {
      date: day,
      transactionCount: daily?.count ?? 0,
      total: daily?.total ?? 0,
      cashSales: daily?.cash ?? 0,
      closing: closing ? present(closing) : null,
    };
  });
  const closing = row ? present(row) : null;
  return {
    date,
    today: now,
    /** Tanggal paling lama yang masih boleh ditutup. */
    firstDate: addDays(now, -CASH_CLOSING_BACKDAYS),
    sales,
    closing,
    canCorrect: row ? correctable(row) : false,
    /** Transaksi yang masuk setelah kasir ditutup (selisih dari snapshot). */
    lateSales: closing
      ? {
          count: sales.transactionCount - METHODS.reduce((n, m) => n + closing.sales[m].count, 0),
          cash: (cents(sales.CASH.total) - cents(closing.cashSales)) / 100,
        }
      : null,
    lastOpening: opening,
    history,
  };
}

/** Hitung kas seharusnya dan selisih dari snapshot penjualan saat ini. */
async function compute(tx: Tx, date: string, data: Values, sales: DaySales) {
  let opening = data.openingCash ?? 0;
  if (data.openingCashMode === "AUTO") {
    const last = await lastOpening(tx, date);
    if (!last)
      throw new DomainError("Belum ada tutup kasir sebelumnya. Isi modal awal secara manual.", 422);
    opening = last.amount;
  }
  const expected = cents(opening) + cents(sales.CASH.total) - cents(data.cashOut);
  if (expected < 0)
    throw new DomainError("Kas keluar melebihi modal awal ditambah penjualan tunai.", 422);
  const difference = cents(data.actualCash) - expected;
  if (difference !== 0 && !data.notes) throw new DomainError("Isi catatan selisih.", 422);
  return {
    openingCash: opening,
    openingCashSource: data.openingCashMode,
    cashOut: data.cashOut,
    cashOutNote: data.cashOut > 0 ? (data.cashOutNote ?? null) : null,
    cashSales: sales.CASH.total,
    qrisSales: sales.QRIS.total,
    transferSales: sales.TRANSFER.total,
    cashCount: sales.CASH.count,
    qrisCount: sales.QRIS.count,
    transferCount: sales.TRANSFER.count,
    qrisChecked: data.qrisChecked,
    transferChecked: data.transferChecked,
    denominations: data.denominations ?? Prisma.DbNull,
    expectedCash: expected / 100,
    actualCash: data.actualCash,
    difference: difference / 100,
    status: status(difference),
    notes: data.notes || null,
    updatedAt: wallTime(),
  };
}

async function lockDate(tx: Tx, date: string) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`cash-closing:${date}`}, 0))`;
}

export async function createClosing(actor: Actor, data: z.infer<typeof cashClosingSchema>) {
  allow(actor, operations);
  const now = today();
  if (data.date > now) throw new DomainError("Tanggal belum tiba.", 422);
  if (data.date < addDays(now, -CASH_CLOSING_BACKDAYS))
    throw new DomainError(
      `Tutup kasir hanya bisa dicatat sampai ${CASH_CLOSING_BACKDAYS} hari ke belakang.`,
      422,
    );
  const row = await db.$transaction(async (tx) => {
    await lockDate(tx, data.date);
    const existing = await tx.cashReconciliation.findFirst({
      where: { ...CLOSING, date: dateValue(data.date) },
      select: { id: true },
    });
    if (existing)
      throw new DomainError(
        "Kasir untuk tanggal ini sudah ditutup. Gunakan Koreksi bila perlu.",
        409,
      );
    const admin = await tx.admin.findUniqueOrThrow({
      where: { id: actor.id },
      select: { name: true },
    });
    const values = await compute(tx, data.date, data, await daySales(tx, data.date));
    const created = await tx.cashReconciliation.create({
      data: {
        ...values,
        date: dateValue(data.date),
        cashierName: admin.name,
        createdAt: values.updatedAt,
      },
    });
    await tx.posAudit.create({
      data: { adminId: actor.id, action: "CASH_CLOSING_CREATED", entityId: created.id },
    });
    return created;
  });
  return present(row);
}

export async function updateClosing(actor: Actor, id: bigint, data: Values) {
  allow(actor, operations);
  const row = await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM cash_reconciliation WHERE id = ${id} FOR UPDATE`;
    const current = await tx.cashReconciliation.findFirst({ where: { ...CLOSING, id } });
    if (!current) throw new DomainError("Tutup kasir tidak ditemukan.", 404);
    if (!correctable(current))
      throw new DomainError("Koreksi hanya bisa di hari yang sama saat kasir ditutup.", 409);
    const date = current.date.toISOString().slice(0, 10);
    const values = await compute(tx, date, data, await daySales(tx, date));
    const updated = await tx.cashReconciliation.update({ where: { id }, data: values });
    await tx.posAudit.create({
      data: { adminId: actor.id, action: "CASH_CLOSING_UPDATED", entityId: id },
    });
    return updated;
  });
  return present(row);
}
