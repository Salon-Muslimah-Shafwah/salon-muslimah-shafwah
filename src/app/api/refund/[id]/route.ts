import type { NextRequest } from "next/server";
import { response, input, type ResourceContext } from "@/server/http";
import { requireActor } from "@/server/auth";
import { refundSale } from "@/server/services/sales";
import { refundSchema } from "@/lib/validation";
export function POST(request: NextRequest, context: ResourceContext) {
  return response(async () =>
    refundSale(
      await requireActor(),
      (await context.params).id,
      (await input(request, refundSchema)).reason,
    ),
  );
}
