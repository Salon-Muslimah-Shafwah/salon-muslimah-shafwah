import type { NextRequest } from "next/server";
import { response, input, type ResourceContext } from "@/server/http";
import { requireActor } from "@/server/auth";
import { saveService } from "@/server/services/catalog";
import { serviceSchema } from "@/lib/validation";
export function PATCH(request: NextRequest, context: ResourceContext) {
  return response(async () =>
    saveService(
      await requireActor(),
      await input(request, serviceSchema.partial()),
      (await context.params).id,
    ),
  );
}
