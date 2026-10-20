import { redirect } from "next/navigation";
import { actor } from "@/server/auth";
import { db } from "@/server/db";
import { BookingForm } from "@/components/booking-form";
import { operations } from "@/lib/rules";
export const dynamic = "force-dynamic";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ serviceId?: string; customerId?: string }>;
}) {
  const params = await searchParams;
  const user = await actor();
  if (!user) {
    const query = new URLSearchParams();
    if (params.serviceId) query.set("serviceId", params.serviceId);
    if (params.customerId) query.set("customerId", params.customerId);
    redirect(`/masuk?lanjut=${encodeURIComponent(`/reservasi${query.size ? `?${query}` : ""}`)}`);
  }
  if (user.role !== "CUSTOMER" && !operations.includes(user.role)) redirect("/admin/reservasi");
  const services = await db.service.findMany({ where: { active: true }, orderBy: { name: "asc" } });
  if (operations.includes(user.role) && !params.customerId) redirect("/admin/pelanggan");
  return (
    <section className="section">
      <p className="overline">Reservasi Shafwah</p>
      <h1>Jadwalkan perawatan Anda.</h1>
      <p>Semua waktu ditampilkan dalam WIB. Anda dapat memilih hingga enam perawatan.</p>
      <BookingForm
        services={services}
        preselected={params.serviceId}
        customerId={operations.includes(user.role) ? params.customerId : undefined}
      />
    </section>
  );
}
