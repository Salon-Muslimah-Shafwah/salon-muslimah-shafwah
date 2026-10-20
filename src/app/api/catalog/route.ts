import { response } from "@/server/http";
import { requireActor } from "@/server/auth";
import { getCatalog } from "@/server/services/catalog";
export function GET() {
  return response(async () => getCatalog(await requireActor()));
}
