"use client";
import { useCallback, useState } from "react";
import Link from "next/link";
import { listBookings } from "./api";
import { useResource } from "@/lib/use-resource";
import { Bookings } from "@/components/bookings";
import { ResourceState } from "@/components/resource-state";
export function BookingManager({ role }: { role: string }) {
  const [day, setDay] = useState("");
  const load = useCallback(() => listBookings(day || undefined), [day]);
  const state = useResource(load);
  return (
    <>
      <div className="section-title">
        <div>
          <h1>Reservasi</h1>
          <p>Pantau kedatangan dan progres perawatan.</p>
        </div>
        {["OWNER", "ADMIN", "CASHIER"].includes(role) && (
          <Link href="/admin/pelanggan">Pilih pelanggan untuk reservasi baru</Link>
        )}
      </div>
      <label className="filter">
        Tampilkan tanggal (WIB)
        <input type="date" value={day} onChange={(event) => setDay(event.target.value)} />
      </label>
      <ResourceState loading={state.loading} error={state.error} retry={state.refresh} />
      {state.data && <Bookings data={state.data} role={role} refresh={state.refresh} />}
      <p className="small muted">
        Menampilkan hingga 100 reservasi terbaru. Gunakan tanggal untuk melihat jadwal harian.
      </p>
    </>
  );
}
