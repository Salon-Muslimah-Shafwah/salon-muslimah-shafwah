import { db } from "@/server/db";
import { allow, type Actor } from "@/lib/rules";
export function listAuditLog(actor: Actor) {
  allow(actor, ["OWNER"]);
  return db.auditLog.findMany({
    include: { actor: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
}
