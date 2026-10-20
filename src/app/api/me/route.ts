import type { NextRequest } from "next/server";
import { response, input } from "@/server/http";
import { requireActor } from "@/server/auth";
import { getAccount, updateProfile } from "@/server/services/account";
import { profileSchema } from "@/lib/validation";
export function GET() {
  return response(async () => getAccount(await requireActor()));
}
export function PATCH(request: NextRequest) {
  return response(async () =>
    updateProfile(await requireActor(), await input(request, profileSchema)),
  );
}
