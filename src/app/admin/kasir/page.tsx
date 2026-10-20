import { requireActor } from "@/server/auth";
import { getCatalog } from "@/server/services/catalog";
import { listCustomers } from "@/server/services/customers";
import { listReservations } from "@/server/services/reservations";
import { Pos } from "@/features/sales/pos";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ reservationId?: string }>;
}) {
  const user = await requireActor();
  const { reservationId } = await searchParams;
  const [catalog, customers, bookings] = await Promise.all([
    getCatalog(user),
    listCustomers(user, ""),
    reservationId ? listReservations(user) : Promise.resolve([]),
  ]);
  const reservation = bookings.find((b) => b.id === reservationId);
  if (reservationId && (!reservation || reservation.status !== "COMPLETED" || reservation.sale))
    return (
      <p>
        Reservasi harus selesai dan belum memiliki transaksi. Pilih reservasi yang sesuai dari
        daftar reservasi.
      </p>
    );
  return (
    <Pos
      catalog={catalog}
      customers={customers.map((c) => ({
        ...c,
        membership: c.membership
          ? { ...c.membership, expiresAt: c.membership.expiresAt?.toISOString() ?? null }
          : null,
      }))}
      reservation={
        reservation
          ? {
              ...reservation,
              startsAt: reservation.startsAt.toISOString(),
              endsAt: reservation.endsAt.toISOString(),
            }
          : undefined
      }
      owner={user.role === "OWNER"}
    />
  );
}
