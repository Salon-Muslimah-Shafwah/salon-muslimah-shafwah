import { z } from "zod";
import { Prisma } from "@prisma/client";
import { db } from "../db.js";
import { addDays, allow, DomainError, wallTime, type Actor } from "../lib/rules.js";
import { insightService } from "./business-insight.js";
import { LEGACY_CATEGORIES } from "./reports.js";

/**
 * Prakiraan permintaan 7 hari. Jumlah item per hari dan kategori dikirim ke layanan Business Insight
 * (`POST /forecast`), yang melatih modelnya saat itu juga; tidak ada file model yang disimpan.
 */
const HISTORY_DAYS = 365;
const CACHE_MS = 60 * 60 * 1000;

const range = { prediksi: z.number(), bawah: z.number(), atas: z.number() };
export const forecastReplySchema = z.discriminatedUnion("cukup", [
  z.object({ cukup: z.literal(false), hari_data: z.number(), minimal_hari: z.number() }),
  z.object({
    cukup: z.literal(true),
    data_sampai: z.iso.date(),
    model: z.enum(["random_forest", "rata_hari_sama"]),
    mae: z.record(z.string(), z.number()),
    harian: z.array(z.object({ tanggal: z.iso.date(), ...range })),
    kategori: z.array(z.object({ kategori: z.string(), minggu_lalu: z.number(), ...range })),
  }),
]);

export interface ForecastCategory {
  name: string;
  /** Perkiraan jumlah item tujuh hari ke depan. */
  items: number;
  low: number;
  high: number;
  /** Jumlah item tujuh hari terakhir yang datanya ada. */
  lastWeek: number;
}
export type Forecast =
  | { ready: false; days: number; minDays: number }
  | {
      ready: true;
      /** Hari transaksi terakhir yang dipakai; prakiraan mulai sehari setelahnya. */
      to: string;
      model: "random_forest" | "rata_hari_sama";
      /** Rata-rata selisih prakiraan per kategori per hari saat diuji ke minggu-minggu terakhir. */
      error: number;
      daily: { date: string; items: number; low: number; high: number }[];
      categories: ForecastCategory[];
    };

export function presentForecast(reply: z.infer<typeof forecastReplySchema>): Forecast {
  if (!reply.cukup) return { ready: false, days: reply.hari_data, minDays: reply.minimal_hari };
  return {
    ready: true,
    to: reply.data_sampai,
    model: reply.model,
    error: reply.mae[reply.model],
    daily: reply.harian.map((day) => ({
      date: day.tanggal,
      items: day.prediksi,
      low: day.bawah,
      high: day.atas,
    })),
    categories: reply.kategori
      .map((row) => ({
        name: row.kategori,
        items: row.prediksi,
        low: row.bawah,
        high: row.atas,
        lastWeek: row.minggu_lalu,
      }))
      .sort((a, b) => b.items - a.items),
  };
}

async function compute(): Promise<Forecast | null> {
  // Hari berjalan belum lengkap, jadi data yang dipakai berhenti kemarin.
  const today = wallTime().toISOString().slice(0, 10);
  const rows = await db.$queryRaw<{ tanggal: string; kategori: string; jumlah: number }[]>(
    Prisma.sql`
      SELECT c.date::date::text AS tanggal,
        CASE WHEN i.treatment_type = 'PACKAGE' THEN 'Paket' ELSE COALESCE(tc.title, 'Tanpa kategori') END AS kategori,
        COUNT(*)::int AS jumlah
      FROM customer_transaction_item i
      JOIN customer_transaction c ON c.id = i.transaction_id
      LEFT JOIN treatment t ON t.id = i.treatment_id
      LEFT JOIN treatment_category tc ON tc.id = t.category_id
      WHERE c.date < ${today}::date AND c.date >= ${addDays(today, -HISTORY_DAYS)}::date
        AND (i.treatment_type = 'PACKAGE' OR t.id IS NOT NULL)
        AND (t.category_id IS NULL OR t.category_id NOT IN ${LEGACY_CATEGORIES})
      GROUP BY 1, 2 ORDER BY 1, 2`,
  );
  const response = await insightService("/forecast", {
    sampai: rows.at(-1)?.tanggal ?? addDays(today, -1),
    data: rows,
  });
  if (!response) return null;
  const reply = forecastReplySchema.safeParse(await response.json().catch(() => null));
  if (!response.ok || !reply.success)
    throw new DomainError("Prakiraan permintaan sedang tidak tersedia.", 502);
  return presentForecast(reply.data);
}

// Dashboard memanggilnya dua kali (kartu dan wawasan) dan hasilnya sama sepanjang hari.
let cache: { day: string; at: number; result: Promise<Forecast | null> } | null = null;

export function currentForecast() {
  const day = wallTime().toISOString().slice(0, 10);
  if (!cache || cache.day !== day || Date.now() - cache.at > CACHE_MS) {
    const entry = { day, at: Date.now(), result: compute() };
    cache = entry;
    // Kegagalan tidak disimpan, supaya "Coba lagi" benar-benar mencoba lagi.
    entry.result.catch(() => {
      if (cache === entry) cache = null;
    });
  }
  return cache.result;
}

export async function forecast(actor: Actor) {
  allow(actor, ["OWNER"]);
  return currentForecast();
}
