import { useState, type FormEvent } from "react";
import { LoaderCircle, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { PhoneInput } from "@/components/phone-input";
import { ResponsiveDialog } from "@/components/responsive-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError, FormFailure } from "@/features/menu/form-parts";
import { errorMessage } from "@/lib/errors";
import { formatPhone } from "@/lib/phone";
import type { Staff } from "@/types/api";
import { saveStylist } from "./api";
import { stylistInput, type StylistErrors } from "./stylist";
import { Alert, AlertDescription } from "@/components/ui/alert";

export function StylistDialog({
  open,
  onOpenChange,
  stylist,
  all,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  stylist: Staff | null;
  all: Staff[];
  onSaved: () => void;
}) {
  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title={stylist ? "Ubah Stylist" : "Tambah Stylist"}
      description="Nama ini tampil di Kasir, struk, formulir reservasi, serta rekap komisi dan gaji."
    >
      {open && (
        <StylistForm
          key={stylist?.id ?? "new"}
          stylist={stylist}
          all={all}
          onCancel={() => onOpenChange(false)}
          onSaved={() => {
            onSaved();
            onOpenChange(false);
          }}
        />
      )}
    </ResponsiveDialog>
  );
}

function StylistForm({
  stylist,
  all,
  onCancel,
  onSaved,
}: {
  stylist: Staff | null;
  all: Staff[];
  onCancel: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(stylist?.name ?? "");
  const [phone, setPhone] = useState(formatPhone(stylist?.phoneNumber ?? ""));
  const [errors, setErrors] = useState<StylistErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFailure(null);
    const result = stylistInput({ name, phone }, stylist, all);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      await saveStylist(result.input, stylist?.id);
      toast.success(stylist ? "Data stylist diperbarui" : `${result.input.name} ditambahkan`);
      onSaved();
    } catch (caught) {
      setFailure(errorMessage(caught, "Stylist gagal disimpan. Silakan coba lagi."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="stylist-name">Nama*</Label>
        <Input
          id="stylist-name"
          autoComplete="off"
          placeholder="Nama panggilan di salon"
          value={name}
          onChange={(event) => setName(event.target.value)}
          aria-invalid={!!errors.name || undefined}
          aria-describedby={errors.name ? "stylist-name-error" : undefined}
        />
        <FieldError id="stylist-name-error" message={errors.name} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="stylist-phone">No. HP</Label>
        <PhoneInput
          id="stylist-phone"
          autoComplete="off"
          placeholder="Opsional"
          value={phone}
          onValueChange={setPhone}
          aria-invalid={!!errors.phone || undefined}
          aria-describedby={errors.phone ? "stylist-phone-error" : "stylist-phone-hint"}
        />
        {errors.phone ? (
          <FieldError id="stylist-phone-error" message={errors.phone} />
        ) : (
          <p id="stylist-phone-hint" className="text-xs text-muted-foreground">
            Hanya terlihat oleh admin, tidak tampil ke pelanggan.
          </p>
        )}
      </div>
      <FormFailure message={failure} />
      <div className="flex justify-end gap-2 pt-1">
        <Button type="button" variant="outline" disabled={saving} onClick={onCancel}>
          Batal
        </Button>
        <Button type="submit" disabled={saving}>
          {saving && <LoaderCircle className="animate-spin" aria-hidden />}
          {stylist ? "Simpan" : "Tambah Stylist"}
        </Button>
      </div>
    </form>
  );
}

export function DeactivateStylistDialog({
  open,
  stylist,
  last,
  saving,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  stylist: Staff | null;
  /** Stylist aktif terakhir: Kasir tidak bisa dipakai setelahnya. */
  last: boolean;
  saving: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(next) => !next && !saving && onCancel()}
      title={stylist ? `Nonaktifkan ${stylist.name}?` : "Nonaktifkan stylist"}
      description="Namanya tidak lagi muncul di Kasir dan formulir reservasi. Riwayat transaksi, komisi, dan gajinya tetap tersimpan, dan bisa diaktifkan lagi kapan saja."
    >
      <div className="space-y-4">
        {last && (
          <Alert>
            <TriangleAlert aria-hidden />
            <AlertDescription>
              Ini stylist aktif terakhir. Kasir tidak bisa mencatat transaksi sampai ada stylist
              aktif lagi.
            </AlertDescription>
          </Alert>
        )}
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="outline" disabled={saving} onClick={onCancel}>
            Batal
          </Button>
          <Button type="button" variant="destructive" disabled={saving} onClick={onConfirm}>
            {saving && <LoaderCircle className="animate-spin" aria-hidden />}
            Nonaktifkan
          </Button>
        </div>
      </div>
    </ResponsiveDialog>
  );
}
