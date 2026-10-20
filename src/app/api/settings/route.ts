import type { NextRequest } from "next/server";
import { response, input } from "@/server/http";
import { requireActor } from "@/server/auth";
import { getSettings, saveSettings } from "@/server/services/settings";
import { settingsSchema } from "@/lib/validation";
export function GET() {
  return response(async () => getSettings(await requireActor()));
}
export function PATCH(request: NextRequest) {
  return response(async () =>
    saveSettings(await requireActor(), await input(request, settingsSchema)),
  );
}
