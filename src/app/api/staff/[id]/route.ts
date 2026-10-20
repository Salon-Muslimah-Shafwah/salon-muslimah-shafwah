import type { NextRequest } from "next/server";
import { response, input, type ResourceContext } from "@/server/http";
import { requireActor } from "@/server/auth";
import { updateStaff } from "@/server/services/staff";
import { staffUpdateSchema } from "@/lib/validation";
export function PATCH(request: NextRequest, context: ResourceContext) {
  return response(async () =>
    updateStaff(
      await requireActor(),
      (await context.params).id,
      await input(request, staffUpdateSchema),
    ),
  );
}
