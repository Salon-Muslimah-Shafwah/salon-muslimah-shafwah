import type { NextRequest } from "next/server";
import { response, input } from "@/server/http";
import { requireActor } from "@/server/auth";
import { listServices, saveService } from "@/server/services/catalog";
import { serviceSchema } from "@/lib/validation";
export function GET() {
  return response(() => listServices());
}
export function POST(request: NextRequest) {
  return response(async () =>
    saveService(await requireActor(), await input(request, serviceSchema)),
  );
}
