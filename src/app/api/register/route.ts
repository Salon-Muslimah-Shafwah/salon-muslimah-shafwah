import type { NextRequest } from "next/server";
import { response, input } from "@/server/http";
import { registerAccount } from "@/server/services/account";
import { registerSchema } from "@/lib/validation";
export function POST(request: NextRequest) {
  return response(async () => registerAccount(await input(request, registerSchema)));
}
