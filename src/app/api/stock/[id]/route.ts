import type { NextRequest } from "next/server";
import { response, input, type ResourceContext } from "@/server/http";
import { requireActor } from "@/server/auth";
import { adjustStock } from "@/server/services/catalog";
import { stockSchema } from "@/lib/validation";
export function POST(request: NextRequest, context: ResourceContext) {
  return response(async () =>
    adjustStock(await requireActor(), (await context.params).id, await input(request, stockSchema)),
  );
}
