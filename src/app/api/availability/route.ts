import type { NextRequest } from "next/server";
import { response } from "@/server/http";
import { requireActor } from "@/server/auth";
import { availability } from "@/server/services/availability";
export function GET(request: NextRequest) {
  return response(async () => {
    const actor = await requireActor();
    const params = request.nextUrl.searchParams;
    return availability(
      actor,
      params.get("day") ?? "",
      params.getAll("serviceId"),
      params.get("staffId") ?? undefined,
    );
  });
}
