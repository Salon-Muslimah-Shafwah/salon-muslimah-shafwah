import type { NextRequest } from "next/server";
import { response, input } from "@/server/http";
import { requireActor } from "@/server/auth";
import { saveHours } from "@/server/services/settings";
import { hoursSchema } from "@/lib/validation";
export function PATCH(request: NextRequest) {
  return response(async () => saveHours(await requireActor(), await input(request, hoursSchema)));
}
