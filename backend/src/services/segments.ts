import { Prisma } from "@prisma/client";
import type { z } from "zod";
import { db } from "../db.js";
import { allow, operations, type Actor } from "../lib/rules.js";
import type { customerSegmentsSchema } from "../lib/validation.js";
import { period, wall, type Range } from "./reports.js";
import {
  RFM_LOOKBACK_DAYS,
  scoreMembers,
  sortSegmentMembers,
  summarizeSegments,
  type MemberActivity,
} from "./rfm.js";

const DAY = 86400000;
/** Kategori teknis "Transaksi Buku" dari buku lama, bukan menu riil. */
const LEGACY_CATEGORIES = Prisma.sql`(14, 15, 16, 17, 18, 19)`;
/** Akun "Pelanggan Umum" dipakai kasir untuk tamu tanpa member; bukan member sungguhan. */
export const GENERAL_CUSTOMER_PREFIX = "pelanggan umum";

const toDay = (date: Date) => date.toISOString().slice(0, 10);

/** Kunjungan member (tanggal unik) dan belanja item non-teknis per member, seperti notebook SCRUM-24. */
export function memberActivity({ start, end }: Range) {
  return db.$queryRaw<MemberActivity[]>(Prisma.sql`
    SELECT c.customer_id::text AS id, MAX(c.date::date)::text AS "lastVisit",
      COUNT(DISTINCT c.date::date)::int AS frequency, SUM(i.price)::float8 AS monetary
    FROM customer_transaction_item i
    JOIN customer_transaction c ON c.id = i.transaction_id
    JOIN customer k ON k.id = c.customer_id
    LEFT JOIN treatment t ON t.id = i.treatment_id
    WHERE c.date >= ${wall(start)} AND c.date < ${wall(end)}
      AND lower(k.name) NOT LIKE ${`${GENERAL_CUSTOMER_PREFIX}%`}
      AND (t.category_id IS NULL OR t.category_id NOT IN ${LEGACY_CATEGORIES})
    GROUP BY c.customer_id`);
}

/**
 * Skor RFM semua member yang berkunjung dalam `RFM_LOOKBACK_DAYS` hari sebelum `end` (eksklusif).
 * Tanggal acuan recency = hari terakhir jendela. Dipakai wawasan (INS-10/13/14) dan daftar segmen,
 * jadi jumlah per segmen di keduanya selalu sama.
 */
export async function scoredMembers(end: Date) {
  const start = new Date(end.getTime() - RFM_LOOKBACK_DAYS * DAY);
  const refDate = toDay(new Date(end.getTime() - DAY));
  const rows = await memberActivity({ start, end });
  return { from: toDay(start), to: refDate, members: scoreMembers(rows, refDate) };
}

/** GET /customers/segments: segmen RFM per member, urut segmen lalu belanja terbesar. */
export async function customerSegments(
  actor: Actor,
  filters: z.infer<typeof customerSegmentsSchema>,
) {
  allow(actor, operations);
  const { end } = period({ to: filters.to });
  const { from, to, members } = await scoredMembers(end);
  const customers = members.length
    ? await db.customer.findMany({
        where: { id: { in: members.map((member) => BigInt(member.id)) } },
        select: { id: true, name: true, phoneNumber: true },
      })
    : [];
  const byId = new Map(customers.map((customer) => [customer.id.toString(), customer]));
  return {
    from,
    to,
    lookbackDays: RFM_LOOKBACK_DAYS,
    summary: summarizeSegments(members),
    members: sortSegmentMembers(members).map((member) => ({
      id: member.id,
      name: byId.get(member.id)?.name ?? "",
      phoneNumber: byId.get(member.id)?.phoneNumber ?? "",
      segment: member.segment,
      lastVisit: member.lastVisit,
      recencyDays: member.recencyDays,
      frequency: member.frequency,
      monetary: member.monetary,
      r: member.r,
      f: member.f,
      m: member.m,
    })),
  };
}
