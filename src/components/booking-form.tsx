"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { availableSlots, bookAppointment } from "@/features/reservations/api";
import { rupiah, tanggal } from "@/lib/format";
import { Button } from "./ui/button";
import type { Service } from "@/types/api";
type Slot = { startsAt: string; time: string; staffId: string; staffName: string };
export function BookingForm({
  services,
  preselected,
  customerId,
}: {
  services: Service[];
  preselected?: string;
  customerId?: string;
}) {
  const router = useRouter();
  const [ids, setIds] = useState<string[]>(
    services.some((s) => s.id === preselected) ? [preselected!] : [],
  );
  const [day, setDay] = useState("");
  const [slots, setSlots] = useState<Slot[]>([]);
  const [selection, setSelection] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false),
    [saving, setSaving] = useState(false);
  const [requestKey, setRequestKey] = useState("");
  const chosen = services.filter((s) => ids.includes(s.id));
  useEffect(() => {
    if (!day || !ids.length) return;
    let current = true;
    availableSlots(day, ids)
      .then((data) => {
        if (current) setSlots(data);
      })
      .catch((e) => {
        if (current) setError(e.message);
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [day, ids]);
  const resetSlots = () => {
    setSelection("");
    setSlots([]);
    setError("");
    setLoading(true);
    setRequestKey("");
  };
  const slot = slots.find((s) => `${s.startsAt}|${s.staffId}` === selection);
  return (
    <div className="booking-layout">
      <div>
        <fieldset>
          <legend>1. Pilih perawatan</legend>
          {services.map((s) => (
            <label className="service-option" key={s.id}>
              <input
                type="checkbox"
                checked={ids.includes(s.id)}
                disabled={saving || (!ids.includes(s.id) && ids.length >= 6)}
                onChange={(e) => {
                  resetSlots();
                  setIds(e.target.checked ? [...ids, s.id] : ids.filter((id) => id !== s.id));
                }}
              />
              <span>
                <strong>{s.name}</strong>
                <small>
                  {s.duration} menit · {rupiah(s.price)}
                </small>
              </span>
            </label>
          ))}
        </fieldset>
        <fieldset>
          <legend>2. Pilih tanggal dan waktu</legend>
          <label>
            Tanggal kunjungan (WIB)
            <input
              type="date"
              value={day}
              disabled={saving}
              onChange={(e) => {
                resetSlots();
                setDay(e.target.value);
              }}
            />
          </label>
          {!ids.length ? (
            <p>Pilih perawatan terlebih dahulu.</p>
          ) : !day ? (
            <p>Pilih tanggal untuk melihat jadwal.</p>
          ) : loading ? (
            <p role="status">Memeriksa jadwal terapis...</p>
          ) : (
            <>
              <label>
                Waktu dan terapis
                <select
                  value={selection}
                  disabled={saving}
                  onChange={(e) => {
                    setSelection(e.target.value);
                    setRequestKey(crypto.randomUUID());
                  }}
                >
                  <option value="">Pilih waktu yang tersedia</option>
                  {slots.map((s) => (
                    <option key={`${s.startsAt}|${s.staffId}`} value={`${s.startsAt}|${s.staffId}`}>
                      {s.time} WIB · {s.staffName}
                    </option>
                  ))}
                </select>
              </label>
              {!slots.length && !error && (
                <p>Belum ada waktu yang tersedia. Silakan pilih tanggal atau perawatan lain.</p>
              )}
            </>
          )}
        </fieldset>
      </div>
      <aside className="summary">
        <p className="overline">Ringkasan reservasi</p>
        <h2>Waktu untuk Anda</h2>
        {chosen.map((s) => (
          <div className="summary-row" key={s.id}>
            <span>{s.name}</span>
            <span>{rupiah(s.price)}</span>
          </div>
        ))}
        <div className="summary-row">
          <strong>Total layanan</strong>
          <strong>{rupiah(chosen.reduce((sum, s) => sum + s.price, 0))}</strong>
        </div>
        <p>{chosen.reduce((sum, s) => sum + s.duration, 0)} menit perawatan</p>
        {slot && (
          <p>
            {tanggal(slot.startsAt)}
            <br />
            Terapis: {slot.staffName}
          </p>
        )}
        <p className="small muted">
          Pembayaran dilakukan di salon. Diskon member, penukaran poin, dan pajak dihitung saat
          pembayaran. Jadwal dicek kembali saat konfirmasi.
        </p>
        {error && (
          <p role="alert" className="field-error">
            {error}
          </p>
        )}
        <Button
          disabled={!slot || saving}
          onClick={async () => {
            if (!slot) return;
            setSaving(true);
            setError("");
            try {
              await bookAppointment({
                requestKey: requestKey || crypto.randomUUID(),
                serviceIds: ids,
                startsAt: slot.startsAt,
                staffId: slot.staffId,
                customerId,
              });
              router.push(customerId ? "/admin/reservasi" : "/akun");
              router.refresh();
            } catch (e) {
              setError(e instanceof Error ? e.message : "Reservasi gagal.");
            } finally {
              setSaving(false);
            }
          }}
        >
          {saving ? "Mengonfirmasi..." : "Konfirmasi reservasi"}
        </Button>
      </aside>
    </div>
  );
}
