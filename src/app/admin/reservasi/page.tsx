import { requireActor } from "@/server/auth";
import { BookingManager } from "@/features/reservations/booking-manager";
export default async function Page() {
  return <BookingManager role={(await requireActor()).role} />;
}
