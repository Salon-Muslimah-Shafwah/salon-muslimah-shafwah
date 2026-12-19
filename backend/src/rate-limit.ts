import { createHash } from "node:crypto";
import { db } from "./db.js";
import { DomainError } from "./lib/rules.js";

export async function rateLimit(
  identity: string,
  limit: number,
  windowSeconds = 900,
  message = "Terlalu banyak percobaan. Silakan coba lagi dalam 15 menit.",
) {
  const key = createHash("sha256").update(identity).digest("hex");
  const rows = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimit" ("key", "count", "expiresAt")
    VALUES (${key}, 1, NOW() + ${windowSeconds} * INTERVAL '1 second')
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimit"."expiresAt" <= NOW() THEN 1 ELSE "RateLimit"."count" + 1 END,
      "expiresAt" = CASE WHEN "RateLimit"."expiresAt" <= NOW() THEN EXCLUDED."expiresAt" ELSE "RateLimit"."expiresAt" END
    RETURNING "count"`;
  // Baris lama tidak dipakai lagi; dibersihkan tiap ada hitungan baru supaya tabel tidak terus tumbuh.
  if (rows[0].count === 1)
    await db.$executeRaw`DELETE FROM "RateLimit" WHERE "expiresAt" < NOW() - INTERVAL '1 day'`;
  if (rows[0].count > limit) throw new DomainError(message, 429);
}
