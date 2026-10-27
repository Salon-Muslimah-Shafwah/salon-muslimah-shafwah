import { db } from "../db.js";
import { allow, type Actor } from "../lib/rules.js";
export function listAuditLog(actor: Actor) {
  allow(actor, ["OWNER"]);
  return db.auditLog.findMany({
    include: { actor: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
}
