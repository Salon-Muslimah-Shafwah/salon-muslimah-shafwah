import type { NextRequest } from "next/server";
import { response, input, type ResourceContext } from "@/server/http";
import { requireActor } from "@/server/auth";
import { updateMembership } from "@/server/services/customers";
import { membershipSchema } from "@/lib/validation";
export function PATCH(request: NextRequest, context: ResourceContext) {
  return response(async () =>
    updateMembership(
      await requireActor(),
      (await context.params).id,
      await input(request, membershipSchema),
    ),
  );
}
