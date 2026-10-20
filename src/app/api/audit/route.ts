import { response } from "@/server/http";
import { requireActor } from "@/server/auth";
import { listAuditLog } from "@/server/services/audit";
export function GET() {
  return response(async () => listAuditLog(await requireActor()));
}
