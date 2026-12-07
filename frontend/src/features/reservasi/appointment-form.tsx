import { useState, type FormEvent } from "react";
import { CircleAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { segmentedGroup, segmentedItem } from "@/components/ui/segmented";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { FieldError, FormFailure, FormFooter, FormSheet } from "@/features/menu/form-parts";
import { useRequest } from "@/hooks/use-request";
import { errorMessage } from "@/lib/errors";
import { cn } from "@/lib/utils";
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
import { createAppointment, loadOptions } from "./api";
import { ServicePicker } from "./service-picker";

/** "Catat Reservasi": janji temu dari WhatsApp, Google Maps atau telepon, langsung Dikonfirmasi. */
export function AppointmentFormSheet({
  open,
  onOpenChange,
  date,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Tanggal awal (tanggal yang sedang dilihat, bila belum lewat). */
  date: string;
  onSaved: (appointment: Appointment) => void;
}) {
  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Catat Reservasi"
      description="Untuk janji temu dari WhatsApp, Google Maps atau telepon. Langsung tercatat Dikonfirmasi."
    >
      <OptionsLoader date={date} onCancel={() => onOpenChange(false)} onSaved={onSaved} />
    </FormSheet>
  );
}

function OptionsLoader({
  date,
  onCancel,
  onSaved,
}: {
  date: string;
  onCancel: () => void;
  onSaved: (appointment: Appointment) => void;
}) {
  const options = useRequest("reservasi-options", loadOptions);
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
  return (
    <StaffForm options={options.state.data} date={date} onCancel={onCancel} onSaved={onSaved} />
  );
}

function StaffForm({
  options,
  date,
  onCancel,
  onSaved,
}: {
  options: AppointmentOptions;
  date: string;
  onCancel: () => void;
  onSaved: (appointment: Appointment) => void;
}) {
  const [source, setSource] = useState<StaffSource>("WHATSAPP");
  const [draft, setDraft] = useState<AppointmentDraft>(() =>
    emptyDraft(date >= options.today ? date : options.today),
  );
  const [errors, setErrors] = useState<DraftErrors>({});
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
    if (!result.ok) {
      setErrors(result.errors);
      const first = FIELD_ORDER.find((field) => result.errors[field]);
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
          <div className={cn(segmentedGroup, "w-full")}>
            {STAFF_SOURCES.map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={source === item}
                className={segmentedItem(source === item, "flex-1")}
                onClick={() => setSource(item)}
              >
                {SOURCE_LABEL[item]}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="space-y-2" id="catat-customerName">
          <Label htmlFor="catat-name">Nama pelanggan*</Label>
          <Input
            id="catat-name"
            autoComplete="off"
            value={draft.customerName}
            onChange={(event) => update({ customerName: event.target.value })}
            aria-invalid={!!errors.customerName || undefined}
            aria-describedby={errors.customerName ? "catat-name-error" : undefined}
          />
          <FieldError id="catat-name-error" message={errors.customerName} />
        </div>

        <div className="space-y-2" id="catat-phone">
          <Label htmlFor="catat-phone-input">No. WhatsApp*</Label>
          <Input
            id="catat-phone-input"
            type="tel"
            inputMode="numeric"
            autoComplete="off"
            placeholder="0812-3456-7890"
            value={draft.phone}
            onChange={(event) => update({ phone: event.target.value })}
            aria-invalid={!!errors.phone || undefined}
            aria-describedby={errors.phone ? "catat-phone-error" : "catat-phone-hint"}
          />
          {errors.phone ? (
            <FieldError id="catat-phone-error" message={errors.phone} />
          ) : (
            <p id="catat-phone-hint" className="text-xs text-muted-foreground">
              Otomatis ditautkan ke member bila nomornya sama.
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-2" id="catat-date">
            <Label htmlFor="catat-date-input">Tanggal*</Label>
            <Input
              id="catat-date-input"
              type="date"
              min={options.today}
              value={draft.date}
              onChange={(event) => update({ date: event.target.value })}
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

        <fieldset className="min-w-0 space-y-2">
          <legend className="mb-2 text-sm font-medium">Stylist</legend>
          <div className="flex flex-wrap gap-2">
            {[{ id: "", name: "Bebas" }, ...options.staff].map((item) => (
              <button
                key={item.id || "bebas"}
                type="button"
                aria-pressed={draft.staffId === item.id}
                onClick={() => update({ staffId: item.id })}
                className={cn(
                  "inline-flex h-11 items-center rounded-md border px-3.5 text-sm font-medium transition-colors md:h-10",
                  draft.staffId === item.id
                    ? "border-primary bg-primary-soft text-primary"
                    : "bg-card hover:bg-muted",
                )}
              >
                {item.name}
              </button>
            ))}
          </div>
        </fieldset>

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
