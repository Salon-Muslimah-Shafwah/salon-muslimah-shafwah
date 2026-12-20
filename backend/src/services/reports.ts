import { Prisma } from "@prisma/client";
import { db } from "../db.js";
import { allow, dateValue, wallTime, type Actor } from "../lib/rules.js";
import type { z } from "zod";
import type { commissionFiltersSchema, periodSchema } from "../lib/validation.js";

const DAY = 86400000;
/** Kategori teknis "Transaksi Buku" dari buku lama, bukan menu riil. */
export const LEGACY_CATEGORIES = Prisma.sql`(14, 15, 16, 17, 18, 19)`;

export type Range = { start: Date; end: Date };

/**
 * Kolom `date` menyimpan jam dinding WIB tanpa zona waktu. Prisma mengirim `Date` di raw query
 * sebagai timestamptz, yang lalu dibandingkan memakai TimeZone sesi database (Asia/Jakarta)
 * sehingga batas hari bergeser 7 jam. Kirim batas periode sebagai timestamp polos.
 */
export function wall(date: Date) {
  return Prisma.sql`${date.toISOString().slice(0, 23)}::timestamp`;
}

export function period(filters: z.infer<typeof periodSchema>): Range {
  const end = filters.to
    ? new Date(dateValue(filters.to)!.getTime() + DAY)
    : new Date(`${wallTime().toISOString().slice(0, 10)}T00:00:00Z`);
  if (!filters.to) end.setUTCDate(end.getUTCDate() + 1);
  const start = filters.from ? dateValue(filters.from)! : new Date(end.getTime() - 30 * DAY);
  return { start, end };
}

/** Periode pembanding dengan panjang yang sama, tepat sebelum `range`. */
export function previousPeriod({ start, end }: Range): Range {
  return { start: new Date(start.getTime() - (end.getTime() - start.getTime())), end: start };
}

/**
 * Persen komisi per item (SCRUM-19): R-01 tarif per menu, R-02 paket pro-rata per treatment,
 * R-05 menu tanpa tarif = NULL (Rp 0, perlu review). R-04: dikalikan ke harga item sebelum diskon.
 * Tarif dibekukan di `customer_transaction_item.commission_percent` saat transaksi, jadi mengubah
 * tarif menu tidak menggeser rekap lama. Item yang tersimpan NULL (menu belum bertarif) mengikuti
 * tarif menu saat ini sampai Owner mengisinya.
 */
const commissionPercent = Prisma.sql`COALESCE(i.commission_percent, CASE WHEN i.treatment_type = 'PACKAGE' AND i.treatment_package_id IS NOT NULL THEN package_commission_percent(i.treatment_package_id, i.price) ELSE t.staff_commission_value END)`;
const commissionAmount = Prisma.sql`COALESCE(ROUND((i.price * (${commissionPercent}) / 100)::numeric), 0)`;

/** Kategori item untuk rekap komisi; paket dihitung sebagai satu kategori (tarif paket R-02). */
const itemCategory = Prisma.sql`CASE WHEN i.treatment_type = 'PACKAGE' AND i.treatment_package_id IS NOT NULL THEN 'Paket' ELSE COALESCE(tc.title, 'Tanpa kategori') END`;

async function lastTransactionDate() {
  const rows = await db.$queryRaw<{ tanggal: string | null }[]>`
    SELECT MAX(date)::date::text AS tanggal FROM customer_transaction`;
  return rows[0]?.tanggal ?? null;
}

/** Kinerja dan komisi per stylist (stylist per item, bukan per transaksi). Dipakai dashboard dan rekap komisi. */
export function stylistCommissions({ start, end }: Range) {
  return db.$queryRaw<
    { id: bigint; nama: string; item: number; omzet: number; komisi: number; perluReview: number }[]
  >`
    SELECT s.id, s.name AS nama, COUNT(*)::int AS item, SUM(i.price)::float8 AS omzet,
      SUM(${commissionAmount})::float8 AS komisi,
      COUNT(*) FILTER (WHERE (${commissionPercent}) IS NULL)::int AS "perluReview"
    FROM customer_transaction_item i
    JOIN customer_transaction c ON c.id = i.transaction_id
    JOIN staff s ON s.id = i.employee_id
    LEFT JOIN treatment t ON t.id = i.treatment_id
    WHERE c.date >= ${wall(start)} AND c.date < ${wall(end)}
    GROUP BY s.id, s.name ORDER BY SUM(i.price) DESC`;
}

export interface CommissionItem {
  id: bigint;
  transaksiId: bigint;
  /** Jam dinding WIB, "YYYY-MM-DDTHH:MI:SS". */
  tanggal: string;
  staffId: bigint;
  stylist: string;
  menu: string;
  kategori: string;
  harga: number;
  /** NULL = menu tanpa tarif komisi (R-05), ditahan Rp 0 untuk direview. */
  persen: number | null;
  komisi: number;
}

/** Item yang dikerjakan stylist dalam periode, terbaru dulu. */
export function commissionItems({ start, end }: Range, staffId: bigint | null) {
  return db.$queryRaw<CommissionItem[]>`
    SELECT i.id, i.transaction_id AS "transaksiId",
      to_char(c.date, 'YYYY-MM-DD"T"HH24:MI:SS') AS tanggal,
      i.employee_id AS "staffId", s.name AS stylist,
      COALESCE(CASE WHEN i.treatment_type = 'PACKAGE' THEN tp.title END, t.title, tp.title, 'Menu tidak dikenal') AS menu,
      ${itemCategory} AS kategori, i.price::float8 AS harga,
      (${commissionPercent})::float8 AS persen, ${commissionAmount}::float8 AS komisi
    FROM customer_transaction_item i
    JOIN customer_transaction c ON c.id = i.transaction_id
    JOIN staff s ON s.id = i.employee_id
    LEFT JOIN treatment t ON t.id = i.treatment_id
    LEFT JOIN treatment_category tc ON tc.id = t.category_id
    LEFT JOIN treatment_package tp ON tp.id = i.treatment_package_id
    WHERE c.date >= ${wall(start)} AND c.date < ${wall(end)}
      ${staffId ? Prisma.sql`AND i.employee_id = ${staffId}` : Prisma.empty}
    ORDER BY c.date DESC, i.id DESC`;
}

async function summary({ start, end }: Range) {
  const [sales, commission] = await Promise.all([
    db.$queryRaw<{ omzet: number; transaksi: number }[]>`
      SELECT COALESCE(SUM(actual_price), 0)::float8 AS omzet, COUNT(*)::int AS transaksi
      FROM customer_transaction WHERE date >= ${wall(start)} AND date < ${wall(end)}`,
    db.$queryRaw<{ komisi: number }[]>`
      SELECT COALESCE(SUM(${commissionAmount}), 0)::float8 AS komisi
      FROM customer_transaction_item i
      JOIN customer_transaction c ON c.id = i.transaction_id
      LEFT JOIN treatment t ON t.id = i.treatment_id
      WHERE c.date >= ${wall(start)} AND c.date < ${wall(end)}`,
  ]);
  const { omzet, transaksi } = sales[0];
  return {
    omzet,
    transaksi,
    rataRataTiket: transaksi ? Math.round(omzet / transaksi) : 0,
    komisi: commission[0].komisi,
  };
}

export async function report(actor: Actor, filters: z.infer<typeof periodSchema>) {
  allow(actor, ["OWNER"]);
  const range = period(filters);
  const { start, end } = range;
  const previous = previousPeriod(range);
  const [daily, treatments, current, before, previousDaily, payments, categories, staff, latest] =
    await Promise.all([
      db.$queryRaw<
        {
          tanggal: string;
          totalTransaksi: bigint;
          jumlahStylist: bigint;
          totalOmzet: number;
          rataRataTiket: number;
        }[]
      >`
      SELECT date::date::text AS tanggal, COUNT(*) AS "totalTransaksi", COUNT(DISTINCT employee_id) AS "jumlahStylist", SUM(actual_price) AS "totalOmzet", AVG(actual_price) AS "rataRataTiket"
      FROM customer_transaction WHERE date >= ${wall(start)} AND date < ${wall(end)}
      GROUP BY date::date ORDER BY date::date`,
      db.$queryRaw<
        { id: bigint; title: string; totalPekerjaan: bigint; totalHarga: number }[]
      >(Prisma.sql`
      SELECT t.id, t.title, COUNT(*) AS "totalPekerjaan", SUM(i.price) AS "totalHarga"
      FROM customer_transaction_item i JOIN treatment t ON t.id = i.treatment_id JOIN customer_transaction c ON c.id = i.transaction_id
      WHERE c.date >= ${wall(start)} AND c.date < ${wall(end)} AND (t.category_id IS NULL OR t.category_id NOT IN ${LEGACY_CATEGORIES})
      GROUP BY t.id, t.title ORDER BY SUM(i.price) DESC`),
      summary(range),
      summary(previous),
      db.$queryRaw<{ tanggal: string; totalOmzet: number; totalTransaksi: number }[]>`
      SELECT date::date::text AS tanggal, SUM(actual_price)::float8 AS "totalOmzet", COUNT(*)::int AS "totalTransaksi"
      FROM customer_transaction WHERE date >= ${wall(previous.start)} AND date < ${wall(previous.end)}
      GROUP BY date::date ORDER BY date::date`,
      db.$queryRaw<{ metode: string; transaksi: number; omzet: number }[]>`
      SELECT payment_method AS metode, COUNT(*)::int AS transaksi, SUM(actual_price)::float8 AS omzet
      FROM customer_transaction WHERE date >= ${wall(start)} AND date < ${wall(end)}
      GROUP BY payment_method ORDER BY COUNT(*) DESC`,
      db.$queryRaw<{ kategori: string; item: number; omzet: number }[]>(Prisma.sql`
      SELECT CASE WHEN i.treatment_type = 'PACKAGE' THEN 'Paket' ELSE COALESCE(tc.title, 'Tanpa kategori') END AS kategori,
        COUNT(*)::int AS item, SUM(i.price)::float8 AS omzet
      FROM customer_transaction_item i
      JOIN customer_transaction c ON c.id = i.transaction_id
      LEFT JOIN treatment t ON t.id = i.treatment_id
      LEFT JOIN treatment_category tc ON tc.id = t.category_id
      WHERE c.date >= ${wall(start)} AND c.date < ${wall(end)} AND (t.category_id IS NULL OR t.category_id NOT IN ${LEGACY_CATEGORIES})
      GROUP BY 1 ORDER BY SUM(i.price) DESC`),
      stylistCommissions(range),
      lastTransactionDate(),
    ]);
  return {
    from: start.toISOString().slice(0, 10),
    to: new Date(end.getTime() - DAY).toISOString().slice(0, 10),
    previousFrom: previous.start.toISOString().slice(0, 10),
    previousTo: new Date(previous.end.getTime() - DAY).toISOString().slice(0, 10),
    lastTransactionDate: latest,
    summary: current,
    previousSummary: before,
    daily,
    previousDaily,
    treatments,
    payments,
    categories,
    staff,
    caveats: [
      "Jam transaksi buku lama merupakan jam input, bukan jam kunjungan.",
      "Pelanggan umum/dummy tidak dapat dipakai untuk retensi, churn, atau RFM.",
      "Satu transaksi buku lama mewakili satu pekerjaan; bukan keranjang pelanggan.",
      "Tren treatment dan omzet per kategori mengecualikan kategori teknis 14 sampai 19; omzet harian tetap mencakup semua transaksi.",
      "Omzet per kategori dan per stylist memakai harga item sebelum diskon voucher.",
      "Komisi memakai tarif yang dibekukan per item saat transaksi. Paket dibagi pro-rata menurut harga minimum komponen dan komisi dibulatkan per treatment. Item tanpa tarif tersimpan mengikuti katalog saat ini.",
    ],
  };
}
export async function exportTransactions(actor: Actor, filters: z.infer<typeof periodSchema>) {
  allow(actor, ["OWNER"]);
  const { start, end } = period(filters);
  return db.customerTransaction.findMany({
    where: { date: { gte: start, lt: end } },
    orderBy: [{ date: "asc" }, { id: "asc" }],
  });
}

/**
 * Rekap komisi stylist (SCRUM-8, baca-saja): ringkasan per stylist, rincian per kategori untuk
 * semua stylist, dan detail item bila `staffId` diisi. Item tanpa tarif dikumpulkan sebagai
 * kategori "Perlu review". Status bayar dan penyesuaian menunggu skema SCRUM-20.
 */
export async function commissions(actor: Actor, filters: z.infer<typeof commissionFiltersSchema>) {
  allow(actor, ["OWNER"]);
  const range = period(filters);
  const staffId = filters.staffId ? BigInt(filters.staffId) : null;
  const [stylists, categories, items, latest] = await Promise.all([
    stylistCommissions(range),
    db.$queryRaw<
      {
        staffId: bigint;
        kategori: string;
        review: boolean;
        tarifMin: number | null;
        tarifMax: number | null;
        item: number;
        omzet: number;
        komisi: number;
      }[]
    >`
      SELECT i.employee_id AS "staffId",
        CASE WHEN (${commissionPercent}) IS NULL THEN 'Perlu review' ELSE ${itemCategory} END AS kategori,
        (${commissionPercent}) IS NULL AS review,
        MIN(${commissionPercent})::float8 AS "tarifMin", MAX(${commissionPercent})::float8 AS "tarifMax",
        COUNT(*)::int AS item, SUM(i.price)::float8 AS omzet, SUM(${commissionAmount})::float8 AS komisi
      FROM customer_transaction_item i
      JOIN customer_transaction c ON c.id = i.transaction_id
      LEFT JOIN treatment t ON t.id = i.treatment_id
      LEFT JOIN treatment_category tc ON tc.id = t.category_id
      WHERE c.date >= ${wall(range.start)} AND c.date < ${wall(range.end)}
      GROUP BY 1, 2, 3 ORDER BY 1, 3, SUM(i.price) DESC`,
    staffId ? commissionItems(range, staffId) : Promise.resolve(null),
    lastTransactionDate(),
  ]);
  return {
    from: range.start.toISOString().slice(0, 10),
    to: new Date(range.end.getTime() - DAY).toISOString().slice(0, 10),
    lastTransactionDate: latest,
    stylists,
    categories,
    items,
  };
}

/** Ekspor CSV item komisi (urut waktu naik) untuk dibuka di Excel. */
export async function exportCommissions(
  actor: Actor,
  filters: z.infer<typeof commissionFiltersSchema>,
) {
  allow(actor, ["OWNER"]);
  const range = period(filters);
  const items = await commissionItems(range, filters.staffId ? BigInt(filters.staffId) : null);
  return { range, items: items.reverse() };
}
