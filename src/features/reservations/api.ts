import { api } from "@/lib/api-client";
import type { z } from "zod";
import { reservationUpdateSchema, type bookingSchema } from "@/lib/validation";
import type { Booking } from "@/types/api";
export function listBookings(day?: string) {
  return api.get<Booking[]>("/reservations", day ? { day } : undefined);
}
export function bookAppointment(data: z.infer<typeof bookingSchema>) {
  return api.post<{ id: string }>("/reservations", data);
}
export function changeBooking(id: string, data: unknown) {
  return api.patch<{ id: string }>(`/reservations/${id}`, reservationUpdateSchema.parse(data));
}
export type Slot = { startsAt: string; time: string; staffId: string; staffName: string };
export function availableSlots(day: string, ids: string[]) {
  return api.get<Slot[]>(
    `/availability?day=${encodeURIComponent(day)}&${ids.map((id) => `serviceId=${encodeURIComponent(id)}`).join("&")}`,
  );
}
