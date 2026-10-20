import { response, type ResourceContext } from "@/server/http";
import { requireActor } from "@/server/auth";
import { getSale } from "@/server/services/sales";
export function GET(_request: Request, context: ResourceContext) {
  return response(async () => getSale(await requireActor(), (await context.params).id));
}
