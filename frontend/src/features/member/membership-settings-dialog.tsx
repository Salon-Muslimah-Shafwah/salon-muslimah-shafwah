import { useState, type FormEvent } from "react";
import { LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { ResponsiveDialog } from "@/components/responsive-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useRequest } from "@/hooks/use-request";
import { errorMessage } from "@/lib/errors";
import type { MembershipSettings } from "@/types/api";
import { membershipSettings, saveMembershipSettings } from "./api";

/** Aturan Member: lama masa member. Biaya dan diskon menyusul setelah keputusan Owner. */
export function MembershipSettingsDialog({
  open,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved?: (settings: MembershipSettings) => void;
}) {
  const settings = useRequest(`membership-settings-form-${open}`, (signal) =>
    open ? membershipSettings(signal) : Promise.resolve(null),
  );
  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Aturan member"
      description="Berlaku untuk pendaftaran dan perpanjangan berikutnya."
      className="sm:max-w-[420px]"
    >
      {settings.state.status === "loading" && <Skeleton className="h-32 rounded-lg" />}
      {settings.state.status === "error" && (
        <div className="space-y-3 text-sm">
          <p className="text-danger">{settings.state.message}</p>
          <Button variant="outline" onClick={settings.retry}>
            Coba lagi
          </Button>
        </div>
      )}
      {settings.state.status === "success" && settings.state.data && (
        <SettingsForm
          key={settings.state.data.periodMonths}
          initial={settings.state.data}
          onCancel={() => onOpenChange(false)}
          onSaved={(saved) => {
            onSaved?.(saved);
            onOpenChange(false);
          }}
        />
      )}
    </ResponsiveDialog>
  );
}

function SettingsForm({
  initial,
  onCancel,
  onSaved,
}: {
  initial: MembershipSettings;
  onCancel: () => void;
  onSaved: (settings: MembershipSettings) => void;
}) {
  const [months, setMonths] = useState(String(initial.periodMonths));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const value = Number(months);
    if (!Number.isInteger(value) || value < 1 || value > 36)
      return setError("Isi 1 sampai 36 bulan.");
    setBusy(true);
    try {
      const saved = await saveMembershipSettings({ periodMonths: value });
      toast.success(`Masa member ${saved.periodMonths} bulan disimpan`);
      onSaved(saved);
    } catch (caught) {
      setError(errorMessage(caught, "Aturan member gagal disimpan."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={(event) => void submit(event)} noValidate>
      <div className="space-y-1.5">
        <Label htmlFor="membership-period">Masa berlaku member</Label>
        <div className="flex items-center gap-2">
          <Input
            id="membership-period"
            type="number"
            inputMode="numeric"
            min={1}
            max={36}
            className="w-28 tabular"
            value={months}
            aria-invalid={!!error}
            aria-describedby="membership-period-help"
            onChange={(event) => {
              setMonths(event.target.value);
              setError(null);
            }}
          />
          <span className="text-sm text-muted-foreground">bulan</span>
        </div>
        {error ? (
          <p id="membership-period-help" className="text-sm text-danger">
            {error}
          </p>
        ) : (
          <p id="membership-period-help" className="text-sm text-muted-foreground">
            Tanggal berakhir member yang sudah ada tidak berubah.
          </p>
        )}
      </div>
      <p className="rounded-lg bg-muted px-3 py-2.5 text-sm text-muted-foreground">
        Biaya daftar, perpanjangan, dan diskon member menyusul setelah aturannya diputuskan.
      </p>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" disabled={busy} onClick={onCancel}>
          Batal
        </Button>
        <Button type="submit" disabled={busy}>
          {busy && <LoaderCircle className="animate-spin" aria-hidden />}
          Simpan
        </Button>
      </div>
    </form>
  );
}
