import type { NextRequest } from "next/server";
import { response, input } from "@/server/http";
import { requireActor } from "@/server/auth";
import { saveProduct } from "@/server/services/catalog";
import { productSchema } from "@/lib/validation";
export function POST(request: NextRequest) {
  return response(async () =>
    saveProduct(await requireActor(), await input(request, productSchema)),
  );
}
