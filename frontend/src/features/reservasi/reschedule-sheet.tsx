import { useState, type FormEvent } from "react";
import { CalendarClock, CircleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { todayJakarta } from "@/features/member/birthday";
import {
  CheckboxCard,
  FieldError,
  FormFailure,
  FormFooter,
  FormSheet,
} from "@/features/menu/form-parts";
import { useRequest } from "@/hooks/use-request";
import { errorMessage } from "@/lib/errors";
import type { Appointment, AppointmentOptions, Id } from "@/types/api";
import { dayLabel, STAFF_TIME, STAFF_TIME_HINT, timeLabel } from "./appointment";
import { loadOptions, loadStaffSchedule, rescheduleAppointment } from "./api";
import { scheduleNotices, type Schedule } from "./schedule";
import { ScheduleNotice } from "./schedule-notice";
import { ScheduleCalendar, SlotGrid } from "./schedule-picker";
import { StylistChips } from "./stylist-chips";
import { Alert, AlertDescription } from "@/components/ui/alert";

/** Ubah Jadwal: pindah tanggal, jam, atau stylist tanpa membatalkan reservasi. */
export function RescheduleSheet({
  appointment,
  automatic,
  onClose,
  onSaved,
}: {
  appointment: Appointment | null;
  /** Perubahan jadwal dikabari lewat WhatsApp otomatis. */
  automatic: boolean;
  onClose: () => void;
  onSaved: (before: Appointment, after: Appointment) => void;
}) {
  return (
    <FormSheet
      open={!!appointment}
      onOpenChange={(open) => !open && onClose()}
      title="Ubah Jadwal"
      description={
        appointment
          ? `${appointment.customerName} · ${appointment.code}. Layanan dan statusnya tetap.`
          : ""
      }
    >
      {appointment && (
        <Loader
          key={appointment.id}
          appointment={appointment}
          automatic={automatic}
          onClose={onClose}
          onSaved={onSaved}
        />
      )}
    </FormSheet>
  );
}

function Loader({
  appointment,
  automatic,
  onClose,
  onSaved,
}: {
  appointment: Appointment;
  automatic: boolean;
  onClose: () => void;
  onSaved: (before: Appointment, after: Appointment) => void;
}) {
  const data = useRequest("ubah-jadwal", (signal) =>
    Promise.all([loadOptions(signal), loadStaffSchedule(todayJakarta(), signal)]),
  );
  if (data.state.status === "loading")
    return (
      <div className="space-y-4 p-5" role="status" aria-label="Memuat jadwal">
        <Skeleton className="h-16" />
        <Skeleton className="h-80" />
        <Skeleton className="h-44" />
      </div>
    );
  if (data.state.status === "error")
    return (
      <div className="flex flex-col items-center gap-3 p-8 text-center">
        <CircleAlert className="size-8 text-destructive" aria-hidden />
        <p className="text-muted-foreground">{data.state.message}</p>
        <Button onClick={data.retry}>Coba lagi</Button>
      </div>
    );
  const [options, schedule] = data.state.data;
  return (
    <RescheduleForm
      appointment={appointment}
      automatic={automatic}
      options={options}
      schedule={schedule}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}

function RescheduleForm({
  appointment,
  automatic,
  options,
  schedule,
  onClose,
  onSaved,
}: {
  appointment: Appointment;
  automatic: boolean;
  options: AppointmentOptions;
  schedule: Schedule;
  onClose: () => void;
  onSaved: (before: Appointment, after: Appointment) => void;
}) {
  const [date, setDate] = useState(appointment.date);
  const [time, setTime] = useState(appointment.time);
  const [staffId, setStaffId] = useState<Id | "">(appointment.staffId ?? "");
  const [notify, setNotify] = useState(true);
  const [timeError, setTimeError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  // Stylist yang sudah nonaktif tetap terlihat selama masih dipesan di reservasi ini.
  const staff =
    appointment.staff && !options.staff.some((item) => item.id === appointment.staffId)
      ? [...options.staff, appointment.staff]
      : options.staff;
  const own = { date: appointment.date, time: appointment.time, staffId: appointment.staffId };
  const unchanged =
    date === appointment.date &&
    time === appointment.time &&
    staffId === (appointment.staffId ?? "");
  const notices = unchanged
    ? []
    : scheduleNotices(
        schedule,
        { date, time, staffId, staffName: staff.find((item) => item.id === staffId)?.name },
        own,
      );

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFailure(null);
    if (!STAFF_TIME.test(time)) return setTimeError(STAFF_TIME_HINT);
    if (unchanged) return setFailure("Jadwalnya belum diubah.");
    setSaving(true);
    try {
      const saved = await rescheduleAppointment(appointment.id, {
        date,
        time,
        staffId: staffId || null,
        notify,
      });
      onSaved(appointment, saved);
    } catch (caught) {
      setFailure(errorMessage(caught, "Jadwal gagal diubah. Silakan coba lagi."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5">
        <Alert>
          <CalendarClock aria-hidden />
          <AlertDescription>
            <span>
              Jadwal sekarang:{" "}
              <span className="font-medium">
                {dayLabel(appointment.date)} pukul {timeLabel(appointment.time)}
              </span>
              , {appointment.staff?.name ?? "stylist bebas"}
            </span>
          </AlertDescription>
        </Alert>
        <ScheduleCalendar schedule={schedule} date={date} staff onDate={setDate} />
        <fieldset className="min-w-0 space-y-2">
          <legend className="mb-2 text-sm font-medium">Jam · {dayLabel(date)}</legend>
          <SlotGrid
            schedule={schedule}
            date={date}
            time={time}
            staffId={staffId}
            staff
            own={own}
            onTime={(next) => {
              setTime(next);
              setTimeError(undefined);
            }}
          />
          <div className="flex items-center gap-3 pt-1">
            <Label htmlFor="ubah-time" className="font-normal text-muted-foreground">
              Jam persis
            </Label>
            <Input
              id="ubah-time"
              type="time"
              min="07:00"
              max="20:45"
              step={900}
              className="w-32"
              value={time}
              onChange={(event) => {
                setTime(event.target.value);
                setTimeError(undefined);
              }}
              aria-invalid={!!timeError || undefined}
              aria-describedby={timeError ? "ubah-time-error" : undefined}
            />
          </div>
          <FieldError id="ubah-time-error" message={timeError} />
        </fieldset>
        <StylistChips staff={staff} value={staffId} onChange={setStaffId} />
        {automatic && (
          <CheckboxCard
            checked={notify}
            onChange={setNotify}
            label="Kabari pelanggan lewat WhatsApp"
            hint="Jadwal lama dan barunya dikirim otomatis setelah disimpan."
          />
        )}
      </div>
      {(notices.length > 0 || failure) && (
        <div className="shrink-0 space-y-2 border-t px-5 pt-3">
          <ScheduleNotice notices={notices} />
          <FormFailure message={failure} />
        </div>
      )}
      <FormFooter saving={saving} submitLabel="Simpan Jadwal" onCancel={onClose} />
    </form>
  );
}
