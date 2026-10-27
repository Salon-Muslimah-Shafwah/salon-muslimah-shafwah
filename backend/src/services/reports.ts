import { Prisma } from "@prisma/client";
import { db } from "../db.js";
import { allow, dateValue, wallTime, type Actor } from "../lib/rules.js";
import type { z } from "zod";
import type { periodSchema } from "../lib/validation.js";

function period(filters: z.infer<typeof periodSchema>) {
  const end = filters.to
    ? new Date(dateValue(filters.to)!.getTime() + 86400000)
    : new Date(`${wallTime().toISOString().slice(0, 10)}T00:00:00Z`);
  if (!filters.to) end.setUTCDate(end.getUTCDate() + 1);
  const start = filters.from ? dateValue(filters.from)! : new Date(end.getTime() - 30 * 86400000);
  return { start, end };
}
export async function report(actor: Actor, filters: z.infer<typeof periodSchema>) {
  allow(actor, ["OWNER"]);
  const { start, end } = period(filters);
  const [daily, treatments] = await Promise.all([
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
      FROM customer_transaction WHERE date >= ${start} AND date < ${end}
      GROUP BY date::date ORDER BY date::date`,
    db.$queryRaw<
      { id: bigint; title: string; totalPekerjaan: bigint; totalHarga: number }[]
    >(Prisma.sql`
      SELECT t.id, t.title, COUNT(*) AS "totalPekerjaan", SUM(i.price) AS "totalHarga"
      FROM customer_transaction_item i JOIN treatment t ON t.id = i.treatment_id JOIN customer_transaction c ON c.id = i.transaction_id
      WHERE c.date >= ${start} AND c.date < ${end} AND (t.category_id IS NULL OR t.category_id NOT IN (14, 15, 16, 17, 18, 19))
      GROUP BY t.id, t.title ORDER BY SUM(i.price) DESC`),
  ]);
  return {
    from: start.toISOString().slice(0, 10),
    to: new Date(end.getTime() - 86400000).toISOString().slice(0, 10),
    daily,
    treatments,
    caveats: [
      "Jam transaksi buku lama merupakan jam input, bukan jam kunjungan.",
      "Pelanggan umum/dummy tidak dapat dipakai untuk retensi, churn, atau RFM.",
      "Satu transaksi buku lama mewakili satu pekerjaan; bukan keranjang pelanggan.",
      "Tren treatment mengecualikan kategori teknis 14 sampai 19; omzet harian tetap mencakup semua transaksi.",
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
