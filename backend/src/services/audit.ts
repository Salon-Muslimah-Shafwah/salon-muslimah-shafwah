import { db } from "../db.js";
import { allow, type Actor } from "../lib/rules.js";
export async function listAuditLog(actor: Actor) {
  allow(actor, ["OWNER"]);
  const rows = await db.posAudit.findMany({ orderBy: { id: "desc" }, take: 100 });
  return rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() }));
}
