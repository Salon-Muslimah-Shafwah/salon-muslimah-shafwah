"use client";
import { useState } from "react";
import Link from "next/link";
import { changeBooking } from "@/features/reservations/api";
import { statusLabel, tanggal } from "@/lib/format";
import type { Booking } from "@/types/api";
import { Button } from "./ui/button";
export function Bookings({
  data,
  role,
  refresh,
}: {
  data: Booking[];
  role: string;
  refresh: () => Promise<void>;
}) {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState("");
  const [rescheduleId, setRescheduleId] = useState(""),
    [newDate, setNewDate] = useState("");
  const mutate = async (id: string, values: unknown) => {
    setError("");
    setBusy(id);
    try {
      await changeBooking(id, values);
      setRescheduleId("");
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Reservasi gagal diperbarui.");
    } finally {
      setBusy("");
    }
  };
  const transitions: Record<string, { value: string; label: string }[]> = {
    PENDING: [{ value: "CONFIRMED", label: "Konfirmasi" }],
    CONFIRMED: [
      { value: "IN_PROGRESS", label: "Mulai perawatan" },
      { value: "NO_SHOW", label: "Tidak hadir" },
    ],
    IN_PROGRESS: [{ value: "COMPLETED", label: "Selesaikan perawatan" }],
  };
  return (
    <>
      {error && (
        <p role="alert" className="field-error">
          {error}
        </p>
      )}
      {!data.length && (
        <p>Belum ada reservasi untuk tampilan ini. Pilih tanggal lain atau buat reservasi baru.</p>
      )}
      <div className="booking-list">
        {data.map((b) => (
          <article className="booking-card" key={b.id}>
            <div className="booking-card-heading">
              <div>
                <strong>{tanggal(b.startsAt)}</strong>
                <p>
                  {b.customer.name} · {b.staff.user.name}
                </p>
              </div>
              <span className="status">{statusLabel[b.status]}</span>
            </div>
            <p>{b.services.map((s) => s.name).join(", ")}</p>
            <div className="actions">
              {role !== "CUSTOMER" &&
                (transitions[b.status] ?? [])
                  .filter(
                    (t) =>
                      !["STAFF", "THERAPIST"].includes(role) ||
                      ["IN_PROGRESS", "COMPLETED"].includes(t.value),
                  )
                  .map((t) => (
                    <Button
                      variant="outline"
                      disabled={busy === b.id}
                      key={t.value}
                      onClick={() => mutate(b.id, { status: t.value })}
                    >
                      {t.label}
                    </Button>
                  ))}
              {!["STAFF", "THERAPIST"].includes(role) &&
                ["PENDING", "CONFIRMED"].includes(b.status) && (
                  <>
                    <Button
                      variant="outline"
                      disabled={busy === b.id}
                      onClick={() => {
                        if (window.confirm("Batalkan reservasi ini?"))
                          void mutate(b.id, { status: "CANCELLED" });
                      }}
                    >
                      Batalkan
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => {
                        setRescheduleId(b.id);
                        setNewDate("");
                      }}
                    >
                      Ubah jadwal
                    </Button>
                  </>
                )}
              {b.status === "COMPLETED" &&
                !b.sale &&
                ["OWNER", "ADMIN", "CASHIER"].includes(role) && (
                  <Button asChild>
                    <Link href={`/admin/kasir?reservationId=${b.id}`}>Proses pembayaran</Link>
                  </Button>
                )}
              {b.sale && !["STAFF", "THERAPIST"].includes(role) && (
                <Link href={`/invoice/${b.sale.id}`}>Lihat invoice</Link>
              )}
            </div>
            {rescheduleId === b.id && (
              <form
                className="inline-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (newDate)
                    void mutate(b.id, { startsAt: new Date(`${newDate}:00+07:00`).toISOString() });
                }}
              >
                <label>
                  Jadwal baru (WIB)
                  <input
                    required
                    type="datetime-local"
                    step="900"
                    value={newDate}
                    onChange={(e) => setNewDate(e.target.value)}
                  />
                </label>
                <Button disabled={busy === b.id}>Simpan jadwal</Button>
                <Button type="button" variant="outline" onClick={() => setRescheduleId("")}>
                  Tutup
                </Button>
              </form>
            )}
          </article>
        ))}
      </div>
    </>
  );
}
