import type { NextRequest } from "next/server";
import { response, input } from "@/server/http";
import { requireActor } from "@/server/auth";
import { createReservation, listReservations } from "@/server/services/reservations";
import { bookingSchema } from "@/lib/validation";
export function GET(request: NextRequest) {
  return response(async () =>
    listReservations(await requireActor(), request.nextUrl.searchParams.get("day") ?? undefined),
  );
}
export function POST(request: NextRequest) {
  return response(async () =>
    createReservation(await requireActor(), await input(request, bookingSchema)),
  );
}
