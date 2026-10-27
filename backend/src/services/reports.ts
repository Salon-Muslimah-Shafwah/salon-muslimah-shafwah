import { db } from "../db.js";
import { allow, jakartaParts, type Actor } from "../lib/rules.js";

export function exportTransactions(actor: Actor) {
  allow(actor, ["OWNER"]);
  return db.sale.findMany({ orderBy: { createdAt: "desc" }, take: 10000 });
}

export async function report(actor: Actor) {
  allow(actor, ["OWNER"]);
  const day = jakartaParts(new Date()).day;
  const today = new Date(`${day}T00:00:00+07:00`);
  const since = new Date(today.getTime() - 29 * 86400000);
  const [chart, payments, customers, members, bookings, completed, popular, recentSales] =
    await Promise.all([
      db.$queryRaw<{ day: string; sales: number; refunds: number }[]>`
      SELECT to_char("createdAt" AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD') AS day,
      COALESCE(SUM(CASE WHEN kind = 'PAYMENT' THEN amount ELSE 0 END), 0)::int AS sales,
      COALESCE(-SUM(CASE WHEN kind = 'REFUND' THEN amount ELSE 0 END), 0)::int AS refunds
      FROM "Payment" WHERE "createdAt" >= ${since} GROUP BY day ORDER BY day`,
      db.payment.groupBy({
        by: ["kind"],
        where: { createdAt: { gte: today } },
        _sum: { amount: true },
      }),
      db.customerProfile.count({ where: { active: true } }),
      db.customerMembership.count({
        where: {
          customer: { active: true },
          tier: { name: { not: "REGULAR" } },
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        },
      }),
      db.reservation.count({
        where: { startsAt: { gte: today, lt: new Date(today.getTime() + 86400000) } },
      }),
      db.reservation.count({
        where: {
          startsAt: { gte: today, lt: new Date(today.getTime() + 86400000) },
          status: "COMPLETED",
        },
      }),
      db.saleItem.groupBy({
        by: ["name"],
        where: { serviceId: { not: null }, sale: { status: "PAID", createdAt: { gte: since } } },
        _sum: { quantity: true },
        orderBy: { _sum: { quantity: "desc" } },
        take: 5,
      }),
      db.sale.findMany({
        orderBy: { createdAt: "desc" },
        take: 5,
        select: {
          id: true,
          invoice: true,
          total: true,
          status: true,
          createdAt: true,
          customer: { select: { name: true } },
        },
      }),
    ]);
  return {
    chart,
    todaySales: payments.find((p) => p.kind === "PAYMENT")?._sum.amount ?? 0,
    todayRefunds: Math.abs(payments.find((p) => p.kind === "REFUND")?._sum.amount ?? 0),
    customers,
    members,
    bookings,
    completed,
    popular,
    recentSales,
  };
}
