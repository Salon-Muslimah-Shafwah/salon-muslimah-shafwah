import type { NextRequest } from "next/server";
import { response, input } from "@/server/http";
import { requireActor } from "@/server/auth";
import { listStaff, createStaff } from "@/server/services/staff";
import { staffCreateSchema } from "@/lib/validation";
export function GET() {
  return response(async () => listStaff(await requireActor()));
}
export function POST(request: NextRequest) {
  return response(async () =>
    createStaff(await requireActor(), await input(request, staffCreateSchema)),
  );
}
