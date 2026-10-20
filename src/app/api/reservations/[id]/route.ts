import type { NextRequest } from "next/server";
import { response, input, type ResourceContext } from "@/server/http";
import { requireActor } from "@/server/auth";
import { updateReservation } from "@/server/services/reservations";
import { reservationUpdateSchema } from "@/lib/validation";
export function PATCH(request: NextRequest, context: ResourceContext) {
  return response(async () => {
    const actor = await requireActor();
    const { id } = await context.params;
    const data = await input(request, reservationUpdateSchema);
    return "status" in data
      ? updateReservation(actor, id, data.status)
      : updateReservation(actor, id, undefined, new Date(data.startsAt));
  });
}
