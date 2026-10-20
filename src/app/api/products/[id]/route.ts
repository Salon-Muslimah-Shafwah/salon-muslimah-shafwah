import type { NextRequest } from "next/server";
import { response, input, type ResourceContext } from "@/server/http";
import { requireActor } from "@/server/auth";
import { saveProduct } from "@/server/services/catalog";
import { productSchema } from "@/lib/validation";
export function PATCH(request: NextRequest, context: ResourceContext) {
  return response(async () =>
    saveProduct(
      await requireActor(),
      await input(request, productSchema.partial()),
      (await context.params).id,
    ),
  );
}
