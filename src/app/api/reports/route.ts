import { response } from "@/server/http";
import { requireActor } from "@/server/auth";
import { report } from "@/server/services/reports";
export function GET() {
  return response(async () => report(await requireActor()));
}
