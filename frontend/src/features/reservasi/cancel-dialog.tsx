import { useState, type FormEvent } from "react";
import { LoaderCircle } from "lucide-react";
import { ResponsiveDialog } from "@/components/responsive-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CheckboxCard, FieldError } from "@/features/menu/form-parts";
import type { Appointment } from "@/types/api";
import { CANCEL_REASONS, dayLabel, timeLabel } from "./appointment";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

type Reason = (typeof CANCEL_REASONS)[number];

/** Tolak (reservasi Baru) atau batalkan (Dikonfirmasi) dengan alasan wajib. */
export function CancelDialog({
  appointment,
  automatic,
  saving,
  onClose,
  onSubmit,
}: {
  appointment: Appointment | null;
  /** Pembatalan dikabari lewat WhatsApp otomatis. */
  automatic: boolean;
  saving: boolean;
  onClose: () => void;
  onSubmit: (reason: string, notify: boolean) => void;
}) {
  const reject = appointment?.status === "NEW";
  return (
    <ResponsiveDialog
      open={!!appointment}
      onOpenChange={(open) => !open && !saving && onClose()}
      title={reject ? "Tolak reservasi?" : "Batalkan reservasi?"}
      description={
        appointment
          ? `${appointment.customerName} · ${dayLabel(appointment.date)} pukul ${timeLabel(appointment.time)}`
          : ""
      }
    >
      {appointment && (
        <ReasonForm
          key={appointment.id}
          reject={reject}
          automatic={automatic}
          saving={saving}
          onClose={onClose}
          onSubmit={onSubmit}
        />
      )}
    </ResponsiveDialog>
  );
}

function ReasonForm({
  reject,
  automatic,
  saving,
  onClose,
  onSubmit,
}: {
  reject: boolean;
  automatic: boolean;
  saving: boolean;
  onClose: () => void;
  onSubmit: (reason: string, notify: boolean) => void;
}) {
  const [reason, setReason] = useState<Reason>("Jadwal penuh");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string>();
  // null = belum disentuh: pelanggan yang membatalkan sendiri tidak perlu dikabari lagi.
  const [choice, setChoice] = useState<boolean | null>(null);
  const notify = choice ?? reason !== "Pelanggan membatalkan";

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const detail = note.trim();
    if (reason === "Lainnya" && !detail) return setError("Tuliskan alasannya.");
    onSubmit(reason === "Lainnya" ? detail : detail ? `${reason}: ${detail}` : reason, notify);
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <fieldset className="min-w-0 space-y-2">
        <legend className="mb-2 text-sm font-medium">Alasan</legend>
        <RadioGroup
          aria-label="Alasan"
          className="grid gap-2 sm:grid-cols-2"
          value={reason}
          onValueChange={(next) => {
            const item = CANCEL_REASONS.find((option) => option === next);
            if (!item) return;
            setReason(item);
            setError(undefined);
          }}
        >
          {CANCEL_REASONS.map((item) => (
            <Label
              key={item}
              htmlFor={`alasan-${item}`}
              className="min-h-11 gap-3 px-3 py-2 leading-snug font-normal has-[[data-state=checked]]:font-medium cursor-pointer rounded-md border bg-card transition-colors hover:bg-accent/50 has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-accent"
            >
              <RadioGroupItem id={`alasan-${item}`} value={item} />
              {item}
            </Label>
          ))}
        </RadioGroup>
      </fieldset>
      <div className="space-y-2">
        <Label htmlFor="cancel-note">
          Catatan{" "}
          <span className="font-normal text-muted-foreground">
            {reason === "Lainnya" ? "(wajib)" : "(opsional)"}
          </span>
        </Label>
        <Textarea
          id="cancel-note"
          rows={2}
          maxLength={400}
          value={note}
          onChange={(event) => {
            setNote(event.target.value);
            setError(undefined);
          }}
          aria-invalid={!!error || undefined}
          aria-describedby={error ? "cancel-note-error" : "cancel-note-hint"}
        />
        <p id="cancel-note-hint" className="text-xs text-muted-foreground">
          Catatan hanya untuk salon, tidak ikut di pesan ke pelanggan.
        </p>
        <FieldError id="cancel-note-error" message={error} />
      </div>
      {automatic ? (
        <CheckboxCard
          checked={notify}
          onChange={setChoice}
          label="Kabari pelanggan lewat WhatsApp"
          hint="Pesannya dikirim otomatis setelah disimpan."
        />
      ) : (
        <p className="text-sm text-muted-foreground">
          Setelah disimpan, kabari pelanggan lewat tombol WhatsApp yang muncul.
        </p>
      )}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" disabled={saving} onClick={onClose}>
          Kembali
        </Button>
        <Button type="submit" variant="destructive" disabled={saving}>
          {saving && <LoaderCircle className="animate-spin" aria-hidden />}
          {reject ? "Tolak reservasi" : "Batalkan reservasi"}
        </Button>
      </div>
    </form>
  );
}
