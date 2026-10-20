import type { NextRequest } from "next/server";
import { response, input, type ResourceContext } from "@/server/http";
import { requireActor } from "@/server/auth";
import { saveTier } from "@/server/services/settings";
import { tierSchema } from "@/lib/validation";
export function PATCH(request: NextRequest, context: ResourceContext) {
  return response(async () =>
    saveTier(
      await requireActor(),
      (await context.params).id,
      (await input(request, tierSchema)).discountBps,
    ),
  );
}
