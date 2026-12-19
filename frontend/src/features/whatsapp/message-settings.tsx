import { useState, type FormEvent } from "react";
import { LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FormFailure } from "@/features/menu/form-parts";
import { errorMessage } from "@/lib/errors";
import type { WhatsappSettings } from "@/types/api";
import { saveWhatsappSettings } from "./api";
import { REMINDER_TIMES } from "./whatsapp";
import { Checkbox } from "@/components/ui/checkbox";

const SWITCHES: {
  key: Exclude<keyof WhatsappSettings, "reminderTime">;
  label: string;
  hint: string;
}[] = [
  {
    key: "sendConfirmed",
    label: "Reservasi diterima",
    hint: "Setelah kasir menekan Konfirmasi.",
  },
  {
    key: "sendCancelled",
    label: "Ditolak atau dibatalkan",
    hint: "Alasan bawaan ikut disebut, catatan kasir tidak.",
  },
  {
    key: "sendRescheduled",
    label: "Jadwal diubah",
    hint: "Menyebut jadwal lama dan jadwal barunya.",
  },
  {
    key: "sendReminder",
    label: "Pengingat H-1",
    hint: "Untuk reservasi Dikonfirmasi yang jadwalnya besok.",
  },
  {
    key: "autoCancel",
    label: "Batal otomatis 24 jam",
    hint: "Meminta konfirmasi pelanggan online. Batal bila admin atau pelanggan belum konfirmasi dalam 24 jam. Pesan pembatalan harus menyala.",
  },
];

/** Jenis pesan yang dikirim otomatis dan jam pengingatnya. */
export function MessageSettings({
  initial,
  onSaved,
}: {
  initial: WhatsappSettings;
  onSaved: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const changed = (Object.keys(initial) as (keyof WhatsappSettings)[]).some(
    (key) => draft[key] !== initial[key],
  );

  async function submit(event: FormEvent) {
    event.preventDefault();
    setFailure(null);
    setSaving(true);
    try {
      await saveWhatsappSettings(draft);
      toast.success("Pengaturan pesan disimpan");
      onSaved();
    } catch (caught) {
      setFailure(errorMessage(caught, "Pengaturan gagal disimpan."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={(event) => void submit(event)}
      aria-labelledby="wa-settings"
      className="flex min-w-0 flex-col rounded-xl border bg-card shadow-xs"
    >
      <div className="border-b px-4 py-3.5 md:px-5">
        <h2 id="wa-settings" className="font-semibold">
          Pesan yang dikirim
        </h2>
      </div>
      <ul className="divide-y">
        {SWITCHES.map(({ key, label, hint }) => (
          <li key={key}>
            <label className="flex cursor-pointer items-start gap-3 px-4 py-3 transition-colors hover:bg-muted/40 md:px-5">
              <Checkbox
                className="mt-0.5"
                checked={draft[key] && (key !== "autoCancel" || draft.sendCancelled)}
                disabled={key === "autoCancel" && !draft.sendCancelled}
                onCheckedChange={(checked) => setDraft({ ...draft, [key]: checked === true })}
              />
              <span className="min-w-0 text-sm leading-snug">
                <span className="block font-medium">{label}</span>
                <span className="block text-muted-foreground">{hint}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      <div className="mt-auto space-y-3 border-t px-4 py-3.5 md:px-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Label htmlFor="wa-reminder">Jam pengingat</Label>
            <Select
              value={draft.reminderTime}
              disabled={!draft.sendReminder}
              onValueChange={(reminderTime) => setDraft({ ...draft, reminderTime })}
            >
              <SelectTrigger id="wa-reminder" className="w-28 tabular">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {REMINDER_TIMES.map((time) => (
                  <SelectItem key={time} value={time}>
                    {time.replace(":", ".")}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button type="submit" variant="outline" disabled={saving || !changed}>
            {saving && <LoaderCircle className="animate-spin" aria-hidden />}
            Simpan
          </Button>
        </div>
        <FormFailure message={failure} />
      </div>
    </form>
  );
}
