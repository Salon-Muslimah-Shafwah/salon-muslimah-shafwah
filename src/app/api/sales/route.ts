import type { NextRequest } from "next/server";
import { response, input } from "@/server/http";
import { requireActor } from "@/server/auth";
import { createSale, listSales } from "@/server/services/sales";
import { saleSchema } from "@/lib/validation";
export function GET() {
  return response(async () => listSales(await requireActor()));
}
export function POST(request: NextRequest) {
  return response(async () => createSale(await requireActor(), await input(request, saleSchema)));
}
