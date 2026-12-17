import { useState, type FormEvent } from "react";
import { CircleAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { todayJakarta } from "@/features/member/birthday";
import { FieldError, FormFailure, FormFooter, FormSheet } from "@/features/menu/form-parts";
import { useRequest } from "@/hooks/use-request";
import { errorMessage } from "@/lib/errors";
import type { Appointment, AppointmentOptions } from "@/types/api";
import {
  appointmentInput,
  emptyDraft,
  FIELD_ORDER,
  SOURCE_LABEL,
  STAFF_SOURCES,
  type AppointmentDraft,
  type DraftErrors,
  type StaffSource,
} from "./appointment";
import { createAppointment, loadOptions, loadStaffSchedule } from "./api";
import { CustomerSearch } from "./customer-search";
import { scheduleNotices, type Schedule } from "./schedule";
import { ScheduleNotice } from "./schedule-notice";
import { ServicePicker } from "./service-picker";
import { StylistChips } from "./stylist-chips";
import { DatePicker } from "@/components/date-picker";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

/** "Catat Reservasi": janji temu dari WhatsApp, Google Maps atau telepon, langsung Dikonfirmasi. */
export function AppointmentFormSheet({
  open,
  onOpenChange,
  date,
  time,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Tanggal awal (tanggal yang sedang dilihat, bila belum lewat). */
  date: string;
  /** Jam awal bila dibuka dari Isi per jam; "" = belum dipilih. */
  time: string;
  onSaved: (appointment: Appointment) => void;
}) {
  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Catat Reservasi"
      description="Untuk janji temu dari WhatsApp, Google Maps atau telepon. Langsung tercatat Dikonfirmasi."
    >
      <OptionsLoader
        date={date}
        time={time}
        onCancel={() => onOpenChange(false)}
        onSaved={onSaved}
      />
    </FormSheet>
  );
}

function OptionsLoader({
  date,
  time,
  onCancel,
  onSaved,
}: {
  date: string;
  time: string;
  onCancel: () => void;
  onSaved: (appointment: Appointment) => void;
}) {
  const options = useRequest("reservasi-options", (signal) =>
    Promise.all([loadOptions(signal), loadStaffSchedule(todayJakarta(), signal)]),
  );
  if (options.state.status === "loading")
    return (
      <div className="space-y-4 p-5" role="status" aria-label="Memuat pilihan layanan">
        <Skeleton className="h-11" />
        <Skeleton className="h-11" />
        <Skeleton className="h-64" />
      </div>
    );
  if (options.state.status === "error")
    return (
      <div className="flex flex-col items-center gap-3 p-8 text-center">
        <CircleAlert className="size-8 text-destructive" aria-hidden />
        <p className="text-muted-foreground">{options.state.message}</p>
        <Button onClick={options.retry}>Coba lagi</Button>
      </div>
    );
  const [choices, schedule] = options.state.data;
  return (
    <StaffForm
      options={choices}
      schedule={schedule}
      date={date}
      time={time}
      onCancel={onCancel}
      onSaved={onSaved}
    />
  );
}

function StaffForm({
  options,
  schedule,
  date,
  time,
  onCancel,
  onSaved,
}: {
  options: AppointmentOptions;
  schedule: Schedule;
  date: string;
  time: string;
  onCancel: () => void;
  onSaved: (appointment: Appointment) => void;
}) {
  const [source, setSource] = useState<StaffSource>("WHATSAPP");
  const [draft, setDraft] = useState<AppointmentDraft>(() => ({
    ...emptyDraft(date >= options.today ? date : options.today),
    time,
  }));
  const [errors, setErrors] = useState<DraftErrors>({});
  /** Pelanggan baru (bukan member yang dipilih dari pencarian). */
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const update = (patch: Partial<AppointmentDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
    setErrors((current) => {
      const next = { ...current };
      for (const key of Object.keys(patch)) delete next[key as keyof DraftErrors];
      return next;
    });
  };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFailure(null);
    const result = appointmentInput(draft, "staff");
    const nextErrors: DraftErrors = result.ok ? {} : { ...result.errors };
    if (!draft.customerId && !adding) {
      nextErrors.customerName = "Pilih member atau isi pelanggan baru.";
      delete nextErrors.phone;
    }
    if (!result.ok || Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      const first = FIELD_ORDER.find((field) => nextErrors[field]);
      document.getElementById(`catat-${first}`)?.scrollIntoView({ block: "center" });
      return;
    }
    setSaving(true);
    try {
      const saved = await createAppointment({ ...result.input, source });
      toast.success(`Reservasi ${saved.code} dicatat`);
      onSaved(saved);
    } catch (caught) {
      setFailure(errorMessage(caught, "Reservasi gagal disimpan. Silakan coba lagi."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5">
        <fieldset className="min-w-0 space-y-2">
          <legend className="mb-2 text-sm font-medium">Sumber</legend>
          <ToggleGroup
            type="single"
            variant="outline"
            className="w-full"
            value={source}
            onValueChange={(value) => {
              const item = STAFF_SOURCES.find((option) => option === value);
              if (item) setSource(item);
            }}
          >
            {STAFF_SOURCES.map((item) => (
              <ToggleGroupItem key={item} value={item} className="flex-1">
                {SOURCE_LABEL[item]}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </fieldset>

        <CustomerSearch
          draft={draft}
          update={update}
          errors={errors}
          adding={adding}
          onAddingChange={setAdding}
        />

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-2" id="catat-date">
            <Label htmlFor="catat-date-input">Tanggal*</Label>
            <DatePicker
              id="catat-date-input"
              min={options.today}
              value={draft.date}
              onChange={(date) => update({ date })}
              aria-invalid={!!errors.date || undefined}
              aria-describedby={errors.date ? "catat-date-error" : undefined}
            />
            <FieldError id="catat-date-error" message={errors.date} />
          </div>
          <div className="space-y-2" id="catat-time">
            <Label htmlFor="catat-time-input">Jam*</Label>
            <Input
              id="catat-time-input"
              type="time"
              min="07:00"
              max="20:45"
              step={900}
              value={draft.time}
              onChange={(event) => update({ time: event.target.value })}
              aria-invalid={!!errors.time || undefined}
              aria-describedby={errors.time ? "catat-time-error" : undefined}
            />
            <FieldError id="catat-time-error" message={errors.time} />
          </div>
        </div>

        <StylistChips
          staff={options.staff}
          value={draft.staffId}
          onChange={(staffId) => update({ staffId })}
        />
        <ScheduleNotice
          notices={scheduleNotices(schedule, {
            ...draft,
            staffName: options.staff.find((item) => item.id === draft.staffId)?.name,
          })}
        />

        <fieldset className="min-w-0 space-y-2" id="catat-keys">
          <legend className="mb-2 flex w-full items-baseline justify-between gap-2 text-sm font-medium">
            Layanan*
            <span className="text-xs font-normal text-muted-foreground tabular" aria-live="polite">
              {draft.keys.length} dipilih
            </span>
          </legend>
          <ServicePicker
            options={options}
            value={draft.keys}
            onChange={(keys) => update({ keys })}
            invalid={!!errors.keys}
            errorId="catat-keys-error"
          />
          <FieldError id="catat-keys-error" message={errors.keys} />
        </fieldset>

        <div className="space-y-2">
          <Label htmlFor="catat-notes">
            Catatan <span className="font-normal text-muted-foreground">(opsional)</span>
          </Label>
          <Textarea
            id="catat-notes"
            rows={2}
            maxLength={500}
            value={draft.notes}
            onChange={(event) => update({ notes: event.target.value })}
          />
        </div>

        <FormFailure message={failure} />
      </div>
      <FormFooter saving={saving} submitLabel="Simpan Reservasi" onCancel={onCancel} />
    </form>
  );
}
