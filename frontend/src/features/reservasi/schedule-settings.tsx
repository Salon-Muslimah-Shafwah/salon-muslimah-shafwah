import { useState, type FormEvent } from "react";
import { CircleAlert, LoaderCircle, LockOpen, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { todayJakarta } from "@/features/member/birthday";
import { FieldError, FormFailure, FormSheet } from "@/features/menu/form-parts";
import { useRequest } from "@/hooks/use-request";
import { errorMessage } from "@/lib/errors";
import { cn } from "@/lib/utils";
import type { AppointmentClosure } from "@/types/api";
import { dayLabel, isOpen, timeLabel } from "./appointment";
import { closeSchedule, loadDay, loadSettings, saveCapacity } from "./api";
import { slotHour } from "./schedule";

/** Tanggal dan jam yang sudah terpilih saat dibuka dari "Tutup jam ini". */
export interface ClosurePreset {
  date: string;
  time: string | null;
}

/** Atur Jadwal: kuota per jam dan tanggal/jam yang ditutup untuk reservasi publik. */
export function ScheduleSettingsSheet({
  preset,
  busy,
  onClose,
  onChanged,
  onReopen,
}: {
  preset: ClosurePreset | null;
  busy: boolean;
  onClose: () => void;
  /** Jadwal berubah; halaman di belakangnya perlu dimuat ulang. */
  onChanged: () => void;
  onReopen: (closure: AppointmentClosure) => Promise<void>;
}) {
  return (
    <FormSheet
      open={!!preset}
      onOpenChange={(open) => !open && onClose()}
      title="Atur Jadwal"
      description="Mengatur tanggal dan jam yang bisa dipilih pelanggan di formulir reservasi."
    >
      {preset && (
        <SettingsBody preset={preset} busy={busy} onChanged={onChanged} onReopen={onReopen} />
      )}
    </FormSheet>
  );
}

function SettingsBody({
  preset,
  busy,
  onChanged,
  onReopen,
}: {
  preset: ClosurePreset;
  busy: boolean;
  onChanged: () => void;
  onReopen: (closure: AppointmentClosure) => Promise<void>;
}) {
  const settings = useRequest("reservasi-pengaturan", loadSettings);
  const [version, setVersion] = useState(0);
  const changed = () => {
    settings.refresh();
    setVersion((value) => value + 1);
    onChanged();
  };
  if (settings.state.status === "loading")
    return (
      <div className="space-y-4 p-5" role="status" aria-label="Memuat pengaturan jadwal">
        <Skeleton className="h-24" />
        <Skeleton className="h-64" />
      </div>
    );
  if (settings.state.status === "error")
    return (
      <div className="flex flex-col items-center gap-3 p-8 text-center">
        <CircleAlert className="size-8 text-destructive" aria-hidden />
        <p className="text-muted-foreground">{settings.state.message}</p>
        <Button onClick={settings.retry}>Coba lagi</Button>
      </div>
    );
  const { slotCapacity, closures } = settings.state.data;
  return (
    <div className="min-h-0 flex-1 divide-y overflow-y-auto px-5 pb-8">
      <CapacityForm key={slotCapacity} initial={slotCapacity} onSaved={changed} />
      <ClosureForm preset={preset} version={version} onSaved={changed} />
      <section className="space-y-3 py-5" aria-labelledby="closures-title">
        <h3 id="closures-title" className="font-semibold">
          Sedang ditutup
        </h3>
        {closures.length ? (
          <ul className="space-y-2">
            {closures.map((closure) => (
              <li key={closure.id} className="space-y-2 rounded-lg border p-3 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium">{dayLabel(closure.date)}</p>
                    <p className="text-muted-foreground">
                      {closure.time ? `Jam ${timeLabel(closure.time)}` : "Seharian"}
                      {closure.reason && ` · ${closure.reason}`}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    disabled={busy}
                    aria-label={`Buka lagi ${dayLabel(closure.date)}${closure.time ? ` jam ${timeLabel(closure.time)}` : ""}`}
                    onClick={() => void onReopen(closure).then(changed)}
                  >
                    <LockOpen />
                    Buka lagi
                  </Button>
                </div>
                {closure.booked > 0 && (
                  <p className="flex items-start gap-1.5 text-warning">
                    <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                    {closure.booked} reservasi masih terjadwal. Kabari pelanggannya.
                  </p>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">
            Belum ada tanggal atau jam yang ditutup mulai hari ini.
          </p>
        )}
      </section>
    </div>
  );
}

function CapacityForm({ initial, onSaved }: { initial: number; onSaved: () => void }) {
  const [value, setValue] = useState(String(initial));
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const capacity = Number(value);
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 20)
      return setError("Isi angka 1 sampai 20.");
    setSaving(true);
    try {
      await saveCapacity(capacity);
      toast.success(`Kuota ${capacity} reservasi per jam disimpan`);
      onSaved();
    } catch (caught) {
      setError(errorMessage(caught, "Kuota gagal disimpan."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} noValidate className="space-y-2 py-5">
      <Label htmlFor="slot-capacity">Kuota per jam</Label>
      <div className="flex items-center gap-2">
        <Input
          id="slot-capacity"
          type="number"
          inputMode="numeric"
          min={1}
          max={20}
          className="w-24 tabular"
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            setError(undefined);
          }}
          aria-invalid={!!error || undefined}
          aria-describedby={error ? "slot-capacity-error" : "slot-capacity-hint"}
        />
        <span className="flex-1 text-sm text-muted-foreground">reservasi</span>
        <Button type="submit" variant="outline" disabled={saving || value === String(initial)}>
          {saving && <LoaderCircle className="animate-spin" aria-hidden />}
          Simpan
        </Button>
      </div>
      <FieldError id="slot-capacity-error" message={error} />
      <p id="slot-capacity-hint" className="text-sm text-muted-foreground">
        Setelah kuota tercapai, pelanggan melihat jam itu Penuh. Reservasi yang sudah ada tidak
        berubah.
      </p>
    </form>
  );
}

const option =
  "inline-flex h-11 items-center justify-center rounded-md border px-3 text-sm font-medium tabular transition-colors disabled:cursor-not-allowed disabled:opacity-45 md:h-10";

function ClosureForm({
  preset,
  version,
  onSaved,
}: {
  preset: ClosurePreset;
  version: number;
  onSaved: () => void;
}) {
  const today = todayJakarta();
  const [date, setDate] = useState(preset.date < today ? today : preset.date);
  const [time, setTime] = useState(preset.time);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const day = useRequest(`tutup-${date}-${version}`, (signal) =>
    date ? loadDay(date, signal) : Promise.resolve(null),
  );
  const data = day.state.status === "success" ? day.state.data : null;
  const hours = data?.hours.filter((hour) => hour.bookable) ?? [];
  const closedHour = time !== null && hours.some((hour) => hour.time === time && hour.closure);
  const affected =
    data?.appointments.filter(
      (item) => isOpen(item.status) && (time === null || slotHour(item.time) === time),
    ).length ?? 0;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setFailure(null);
    setSaving(true);
    try {
      await closeSchedule({ date, time, reason: reason.trim() || null });
      toast.success(`${dayLabel(date)}${time ? ` jam ${timeLabel(time)}` : ""} ditutup`);
      setReason("");
      setTime(null);
      onSaved();
    } catch (caught) {
      setFailure(errorMessage(caught, "Jadwal gagal ditutup."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} noValidate className="space-y-4 py-5">
      <h3 className="font-semibold">Tutup tanggal atau jam</h3>
      <div className="space-y-2">
        <Label htmlFor="closure-date">Tanggal</Label>
        <Input
          id="closure-date"
          type="date"
          min={today}
          value={date}
          onChange={(event) => {
            setDate(event.target.value);
            setTime(null);
            setFailure(null);
          }}
        />
      </div>
      <fieldset className="min-w-0 space-y-2" disabled={!data || !!data.closure}>
        <legend className="mb-2 text-sm font-medium">Yang ditutup</legend>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {[null, ...hours.map((hour) => hour.time)].map((value) => {
            const closed = hours.some((hour) => hour.time === value && hour.closure);
            return (
              <button
                key={value ?? "seharian"}
                type="button"
                disabled={closed}
                aria-pressed={time === value}
                aria-label={
                  value ? `Jam ${timeLabel(value)}${closed ? ", sudah ditutup" : ""}` : undefined
                }
                onClick={() => setTime(value)}
                className={cn(
                  option,
                  time === value
                    ? "border-primary bg-primary-soft text-primary"
                    : "bg-card hover:bg-muted",
                )}
              >
                {value ? timeLabel(value) : "Seharian"}
              </button>
            );
          })}
        </div>
      </fieldset>
      {data?.closure ? (
        <p className="text-sm text-muted-foreground">Tanggal ini sudah ditutup seharian.</p>
      ) : (
        <>
          <div className="space-y-2">
            <Label htmlFor="closure-reason">
              Alasan <span className="font-normal text-muted-foreground">(opsional)</span>
            </Label>
            <Input
              id="closure-reason"
              maxLength={100}
              placeholder="Contoh: libur Lebaran"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Hanya terlihat di aplikasi kasir. Pelanggan cukup melihat Tutup.
            </p>
          </div>
          {affected > 0 && (
            <p
              role="status"
              className="flex items-start gap-2 rounded-lg border border-warning/30 bg-tone-amber-soft px-3 py-2.5 text-sm text-warning"
            >
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              Ada {affected} reservasi di waktu ini. Reservasinya tidak ikut dibatalkan, jadi kabari
              pelanggannya.
            </p>
          )}
          <Button type="submit" className="w-full" disabled={saving || !data || closedHour}>
            {saving && <LoaderCircle className="animate-spin" aria-hidden />}
            {time ? `Tutup jam ${timeLabel(time)}` : "Tutup seharian"}
          </Button>
        </>
      )}
      {day.state.status === "error" && <FormFailure message={day.state.message} />}
      <FormFailure message={failure} />
    </form>
  );
}
