"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, Clock3, LoaderCircle } from "lucide-react";
import { availableSlots, bookAppointment, type Slot } from "@/features/reservations/api";
import { uniqueSlotTimes } from "@/features/reservations/slots";
import { jakartaParts } from "@/lib/rules";
import { rupiah, tanggal } from "@/lib/format";
import { Button } from "./ui/button";
import type { Service } from "@/types/api";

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
  const [serviceIds, setServiceIds] = useState<string[]>(
    preselected && services.some((service) => service.id === preselected) ? [preselected] : [],
  );
  const [day, setDay] = useState("");
  const [slots, setSlots] = useState<Slot[]>([]);
  const [selectedTime, setSelectedTime] = useState("");
  const [staffId, setStaffId] = useState("");
  const [availabilityError, setAvailabilityError] = useState("");
  const [submissionError, setSubmissionError] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [retry, setRetry] = useState(0);
  const [requestKey, setRequestKey] = useState("");
  const chosen = services.filter((service) => serviceIds.includes(service.id));
  const matchingSlots = slots.filter((slot) => slot.startsAt === selectedTime);
  const selectedSlot = matchingSlots.find((slot) => !staffId || slot.staffId === staffId);
  const [{ minimumDate, maximumDate }] = useState(() => ({
    minimumDate: jakartaParts(new Date()).day,
    maximumDate: jakartaParts(new Date(Date.now() + 90 * 86400000)).day,
  }));

  useEffect(() => {
    if (!day || !serviceIds.length) return;
    let current = true;
    availableSlots(day, serviceIds)
      .then((data) => {
        if (current) setSlots(data);
      })
      .catch((error) => {
        if (current) setAvailabilityError(error.message);
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [day, serviceIds, retry]);

  function resetAvailability() {
    setSelectedTime("");
    setStaffId("");
    setSlots([]);
    setAvailabilityError("");
    setSubmissionError("");
    setLoading(true);
    setRequestKey("");
  }

  return (
    <>
      <ol className="booking-progress" aria-label="Langkah reservasi">
        <li data-complete={!!chosen.length}>
          <span>1</span>Perawatan
        </li>
        <li data-complete={!!selectedSlot}>
          <span>2</span>Jadwal dan terapis
        </li>
        <li>
          <span>3</span>Konfirmasi
        </li>
      </ol>
      <div className="booking-layout">
        <div>
          <fieldset disabled={saving}>
            <legend>1. Pilih perawatan</legend>
            <p className="booking-help">
              Anda dapat menggabungkan hingga enam perawatan dalam satu kunjungan.
            </p>
            <div className="service-grid">
              {services.map((service) => (
                <label className="service-option" key={service.id}>
                  <input
                    type="checkbox"
                    checked={serviceIds.includes(service.id)}
                    disabled={!serviceIds.includes(service.id) && serviceIds.length >= 6}
                    onChange={(event) => {
                      resetAvailability();
                      setServiceIds(
                        event.target.checked
                          ? [...serviceIds, service.id]
                          : serviceIds.filter((id) => id !== service.id),
                      );
                    }}
                  />
                  <span>
                    <strong>{service.name}</strong>
                    <small>
                      {service.duration} menit · {rupiah(service.price)}
                    </small>
                  </span>
                </label>
              ))}
            </div>
            {!services.length && (
              <p>Belum ada perawatan yang dapat dipesan. Silakan hubungi pengelola salon.</p>
            )}
            <p className="booking-help" role="status">
              {chosen.length
                ? `${chosen.length} perawatan dipilih${chosen.length === 6 ? ". Batas perawatan sudah tercapai." : "."}`
                : "Pilih perawatan untuk melanjutkan."}
            </p>
          </fieldset>
          <fieldset disabled={saving || !chosen.length}>
            <legend>2. Pilih jadwal dan terapis</legend>
            <label htmlFor="booking-day">
              Tanggal kunjungan (WIB)
              <input
                id="booking-day"
                type="date"
                min={minimumDate}
                max={maximumDate}
                value={day}
                onChange={(event) => {
                  resetAvailability();
                  setDay(event.target.value);
                }}
              />
            </label>
            {!chosen.length ? (
              <p className="booking-help">
                Pilih perawatan terlebih dahulu untuk memeriksa durasi dan jadwal.
              </p>
            ) : !day ? (
              <p className="booking-help">
                Pilih tanggal kunjungan untuk melihat waktu yang tersedia.
              </p>
            ) : loading ? (
              <p role="status" className="booking-help">
                Memeriksa jadwal yang sesuai dengan perawatan Anda...
              </p>
            ) : availabilityError ? (
              <div role="alert">
                <p className="field-error">{availabilityError}</p>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    resetAvailability();
                    setRetry(retry + 1);
                  }}
                >
                  Periksa jadwal kembali
                </Button>
              </div>
            ) : !slots.length ? (
              <p className="notice">
                Belum ada waktu yang tersedia pada tanggal ini. Silakan pilih tanggal atau kombinasi
                perawatan lain.
              </p>
            ) : (
              <>
                <p className="booking-help" id="time-help">
                  Pilih jam mulai. Semua waktu menggunakan WIB.
                </p>
                <div className="time-options" role="group" aria-labelledby="time-help">
                  {uniqueSlotTimes(slots).map((time) => (
                    <label className="time-option" key={time.startsAt}>
                      <input
                        type="radio"
                        name="booking-time"
                        value={time.startsAt}
                        checked={selectedTime === time.startsAt}
                        onChange={() => {
                          setSelectedTime(time.startsAt);
                          setStaffId("");
                          setSubmissionError("");
                          setRequestKey(crypto.randomUUID());
                        }}
                      />
                      <span>{time.time}</span>
                    </label>
                  ))}
                </div>
                {selectedSlot && (
                  <label htmlFor="booking-therapist">
                    Terapis
                    <select
                      id="booking-therapist"
                      value={staffId}
                      onChange={(event) => {
                        setStaffId(event.target.value);
                        setSubmissionError("");
                        setRequestKey(crypto.randomUUID());
                      }}
                    >
                      <option value="">Pilihkan terapis yang tersedia</option>
                      {matchingSlots.map((slot) => (
                        <option key={slot.staffId} value={slot.staffId}>
                          {slot.staffName}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </>
            )}
          </fieldset>
        </div>
        <aside className="summary" aria-labelledby="summary-heading">
          <p className="overline">Ringkasan kunjungan</p>
          <h2 id="summary-heading">3. Periksa reservasi</h2>
          {!chosen.length && (
            <p className="booking-help">Perawatan yang Anda pilih akan muncul di sini.</p>
          )}
          {chosen.map((service) => (
            <div className="summary-row" key={service.id}>
              <span>{service.name}</span>
              <span>{rupiah(service.price)}</span>
            </div>
          ))}
          <div className="summary-row summary-total">
            <strong>Total layanan</strong>
            <strong>{rupiah(chosen.reduce((sum, service) => sum + service.price, 0))}</strong>
          </div>
          {!!chosen.length && (
            <div className="summary-selected">
              <Clock3 size={18} aria-hidden="true" />
              <div>
                {chosen.reduce((sum, service) => sum + service.duration, 0)} menit perawatan
                <small>Seluruh perawatan dilakukan berurutan.</small>
              </div>
            </div>
          )}
          {selectedSlot && (
            <div className="summary-selected">
              <CalendarDays size={18} aria-hidden="true" />
              <div>
                {tanggal(selectedSlot.startsAt)}
                <small>
                  {staffId
                    ? `Terapis: ${selectedSlot.staffName}`
                    : "Terapis dipilihkan sesuai ketersediaan."}
                </small>
              </div>
            </div>
          )}
          <p className="summary-disclaimer">
            Pembayaran dilakukan di salon. Diskon member, penukaran poin, dan pajak dihitung saat
            pembayaran. Jadwal diperiksa kembali saat konfirmasi.
          </p>
          {submissionError && (
            <p role="alert" className="form-error">
              {submissionError}
            </p>
          )}
          <Button
            disabled={!selectedSlot || saving}
            aria-busy={saving}
            onClick={async () => {
              if (!selectedSlot) return;
              setSaving(true);
              setSubmissionError("");
              const key = requestKey || crypto.randomUUID();
              setRequestKey(key);
              try {
                await bookAppointment({
                  requestKey: key,
                  serviceIds,
                  startsAt: selectedSlot.startsAt,
                  staffId: staffId || undefined,
                  customerId,
                });
                router.push(customerId ? "/admin/reservasi" : "/akun?reservasi=berhasil");
                router.refresh();
              } catch (error) {
                setSubmissionError(
                  error instanceof Error ? error.message : "Reservasi gagal. Silakan coba kembali.",
                );
              } finally {
                setSaving(false);
              }
            }}
          >
            {saving && <LoaderCircle size={17} className="spinner" aria-hidden="true" />}
            {saving ? "Mengonfirmasi..." : "Konfirmasi reservasi"}
          </Button>
          <p className="summary-disclaimer">
            Dengan mengonfirmasi, Anda menyetujui <a href="/ketentuan">ketentuan reservasi</a>.
          </p>
        </aside>
      </div>
    </>
  );
}
