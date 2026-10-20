import type { NextRequest } from "next/server";
import { response, input, type ResourceContext } from "@/server/http";
import { requireActor } from "@/server/auth";
import { updateCustomer } from "@/server/services/customers";
import { customerSchema } from "@/lib/validation";
export function PATCH(request: NextRequest, context: ResourceContext) {
  return response(async () =>
    updateCustomer(
      await requireActor(),
      (await context.params).id,
      await input(request, customerSchema),
    ),
  );
}
