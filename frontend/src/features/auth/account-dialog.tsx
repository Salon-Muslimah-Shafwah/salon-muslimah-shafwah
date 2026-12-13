import { useState, type FormEvent } from "react";
import { LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { PasswordInput } from "@/components/password-input";
import { ResponsiveDialog } from "@/components/responsive-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError, FormFailure } from "@/features/menu/form-parts";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import type { Admin } from "@/types/api";
import {
  accountInput,
  MIN_PASSWORD,
  needsCurrentPassword,
  type AccountDraft,
  type AccountErrors,
} from "./account";
import { useAdmin, useSession } from "./session";

/** Ubah nama, nama pengguna, dan kata sandi admin. */
export function AccountDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Akun & kata sandi"
      description="Satu akun ini dipakai untuk membuka Kasir dan semua laporan."
      className="md:max-h-[90dvh] md:overflow-y-auto"
    >
      {open && <AccountForm onClose={() => onOpenChange(false)} />}
    </ResponsiveDialog>
  );
}

function AccountForm({ onClose }: { onClose: () => void }) {
  const admin = useAdmin();
  const { updateAdmin, endSession } = useSession();
  const [draft, setDraft] = useState<AccountDraft>({
    name: admin.name,
    username: admin.username,
    password: "",
    repeat: "",
    currentPassword: "",
  });
  const [errors, setErrors] = useState<AccountErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const locked = needsCurrentPassword(draft, admin);

  const field = (key: keyof AccountDraft) => ({
    id: `account-${key}`,
    name: `account-${key}`,
    value: draft[key],
    onChange: (event: { target: { value: string } }) =>
      setDraft((current) => ({ ...current, [key]: event.target.value })),
    "aria-invalid": !!errors[key] || undefined,
    "aria-describedby": errors[key] ? `account-${key}-error` : undefined,
  });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFailure(null);
    const result = accountInput(draft, admin);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    if (!Object.keys(result.input).length) {
      onClose();
      return;
    }
    setSaving(true);
    try {
      const { data } = await api.patch<Admin>("/me", result.input);
      // Server mencabut semua sesi setelah kata sandi diganti, termasuk sesi ini.
      if (result.input.password) {
        endSession("Kata sandi sudah diganti. Masuk lagi dengan kata sandi baru.");
        return;
      }
      updateAdmin(data);
      toast.success("Akun diperbarui");
      onClose();
    } catch (caught) {
      setFailure(errorMessage(caught, "Akun gagal disimpan. Silakan coba lagi."));
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="account-name">Nama</Label>
          <Input {...field("name")} autoComplete="name" />
          <FieldError id="account-name-error" message={errors.name} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="account-username">Nama pengguna</Label>
          <Input {...field("username")} autoComplete="username" autoCapitalize="none" />
          <FieldError id="account-username-error" message={errors.username} />
        </div>
      </div>

      <fieldset className="space-y-4 border-t pt-4">
        <legend className="sr-only">Ganti kata sandi</legend>
        <div aria-hidden>
          <p className="text-sm font-semibold">Ganti kata sandi</p>
          <p className="text-xs text-muted-foreground">Kosongkan bila tidak ingin mengganti.</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="account-password">Kata sandi baru</Label>
          <PasswordInput
            {...field("password")}
            autoComplete="new-password"
            placeholder={`Minimal ${MIN_PASSWORD} karakter`}
          />
          <FieldError id="account-password-error" message={errors.password} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="account-repeat">Ketik ulang kata sandi baru</Label>
          <PasswordInput {...field("repeat")} autoComplete="new-password" />
          <FieldError id="account-repeat-error" message={errors.repeat} />
        </div>
      </fieldset>

      {locked && (
        <div className="space-y-2 rounded-lg border bg-muted/50 p-4">
          <Label htmlFor="account-currentPassword">Kata sandi sekarang*</Label>
          <PasswordInput
            {...field("currentPassword")}
            autoComplete="current-password"
            className="bg-card"
          />
          <FieldError id="account-currentPassword-error" message={errors.currentPassword} />
          <p className="text-xs text-muted-foreground">
            {draft.password
              ? "Setelah disimpan, semua perangkat keluar dan harus masuk lagi."
              : "Diperlukan untuk mengganti nama pengguna."}
          </p>
        </div>
      )}

      <FormFailure message={failure} />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" disabled={saving} onClick={onClose}>
          Batal
        </Button>
        <Button type="submit" disabled={saving}>
          {saving && <LoaderCircle className="animate-spin" aria-hidden />}
          Simpan
        </Button>
      </div>
    </form>
  );
}
