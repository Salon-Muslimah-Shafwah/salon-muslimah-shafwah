import { Prisma } from "@prisma/client";
import type { z } from "zod";
import { db } from "../db.js";
import { allow, DomainError, operations, owns, type Actor } from "../lib/rules.js";
import type { treatmentHistorySchema } from "../lib/validation.js";

export async function treatmentHistory(
  actor: Actor,
  customerId: string,
  filters: z.infer<typeof treatmentHistorySchema>,
) {
  allow(actor, [...operations, "CUSTOMER"]);
  owns(actor, customerId);
  const from = filters.from ? new Date(`${filters.from}T00:00:00+07:00`) : null;
  const to = filters.to
    ? new Date(new Date(`${filters.to}T00:00:00+07:00`).getTime() + 86400000)
    : null;
  const events = Prisma.sql`
    SELECT r.id, 'RESERVATION' AS kind, r."startsAt" AS "performedAt"
    FROM "Reservation" r WHERE r."customerId" = ${customerId} AND r.status = 'COMPLETED'
    UNION ALL
    SELECT s.id, 'WALK_IN' AS kind, s."createdAt" AS "performedAt"
    FROM "Sale" s WHERE s."customerId" = ${customerId} AND s."reservationId" IS NULL
      AND EXISTS (SELECT 1 FROM "SaleItem" i WHERE i."saleId" = s.id AND i."serviceId" IS NOT NULL)`;
  const filtered = Prisma.sql`SELECT * FROM (${events}) history
    WHERE (${from}::timestamptz IS NULL OR "performedAt" >= ${from})
      AND (${to}::timestamptz IS NULL OR "performedAt" < ${to})`;

  return db.$transaction(
    async (tx) => {
      const customer = await tx.customerProfile.findUnique({
        where: { id: customerId },
        select: { id: true, name: true },
      });
      if (!customer) throw new DomainError("Pelanggan tidak ditemukan.", 404);
      const [count] = await tx.$queryRaw<
        { total: number }[]
      >`SELECT COUNT(*)::int AS total FROM (${filtered}) history`;
      const rows = await tx.$queryRaw<
        { id: string; kind: "RESERVATION" | "WALK_IN"; performedAt: Date }[]
      >`
      SELECT * FROM (${filtered}) history ORDER BY "performedAt" DESC, id ASC, kind ASC
      LIMIT ${filters.limit} OFFSET ${(filters.page - 1) * filters.limit}`;
      const [bookings, sales] = await Promise.all([
        tx.reservation.findMany({
          where: {
            id: { in: rows.filter((row) => row.kind === "RESERVATION").map((row) => row.id) },
          },
          select: {
            id: true,
            endsAt: true,
            staff: { select: { user: { select: { name: true } } } },
            services: {
              orderBy: { position: "asc" },
              select: { serviceId: true, name: true, unitPrice: true, duration: true },
            },
            sale: { select: { id: true, invoice: true, status: true } },
          },
        }),
        tx.sale.findMany({
          where: { id: { in: rows.filter((row) => row.kind === "WALK_IN").map((row) => row.id) } },
          select: {
            id: true,
            invoice: true,
            status: true,
            items: {
              where: { serviceId: { not: null } },
              orderBy: { id: "asc" },
              select: { serviceId: true, name: true, unitPrice: true, quantity: true },
            },
          },
        }),
      ]);
      const data = rows.map((row) => {
        if (row.kind === "RESERVATION") {
          const booking = bookings.find((item) => item.id === row.id);
          if (!booking) throw new Error("Reservation history row missing");
          return {
            ...row,
            endsAt: booking.endsAt,
            staffName: booking.staff.user.name,
            services: booking.services.map((service) => ({ ...service, quantity: 1 })),
            sale: booking.sale,
          };
        }
        const sale = sales.find((item) => item.id === row.id);
        if (!sale) throw new Error("Walk-in history row missing");
        // shortcut: POS belum merekam terapis/durasi walk-in, tambahkan snapshot jika informasi ini dibutuhkan.
        return {
          ...row,
          endsAt: null,
          staffName: null,
          services: sale.items.map((item) => ({ ...item, duration: null })),
          sale: { id: sale.id, invoice: sale.invoice, status: sale.status },
        };
      });
      return { customer, data, total: count.total, page: filters.page, limit: filters.limit };
    },
    { isolationLevel: "RepeatableRead" },
  );
}
