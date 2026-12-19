import { useEffect, useState, type FormEvent } from "react";
import { KeyRound, LoaderCircle, Plus, RotateCw } from "lucide-react";
import { toast } from "sonner";
import { PasswordInput } from "@/components/password-input";
import { ResponsiveDialog } from "@/components/responsive-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { FieldError, FormFailure } from "@/features/menu/form-parts";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import type { ManagedAdmin } from "@/types/api";
import { MIN_PASSWORD } from "./account";
import {
  emptyNewAccount,
  newAccountInput,
  resetPasswordErrors,
  type NewAccountDraft,
  type NewAccountErrors,
} from "./accounts";
import { useAdmin } from "./session";

type View =
  | { kind: "list" }
  | { kind: "add" }
  | { kind: "reset"; account: ManagedAdmin }
  | { kind: "deactivate"; account: ManagedAdmin };

const TITLES: Record<View["kind"], [string, string]> = {
  list: ["Kelola akun", "Akun lain bisa memakai semua fitur, kecuali Kelola akun."],
  add: ["Tambah akun", "Akun baru langsung bisa masuk dengan nama pengguna dan kata sandi ini."],
  reset: ["Reset kata sandi", "Akun ini keluar dari semua perangkat setelah disimpan."],
  deactivate: ["Nonaktifkan akun", "Akun yang nonaktif tidak bisa masuk sampai diaktifkan lagi."],
};

/** Owner menambah, mereset kata sandi, dan mengaktifkan/menonaktifkan akun login lain. */
export function AccountsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [view, setView] = useState<View>({ kind: "list" });
  const [title, description] = TITLES[view.kind];
  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) setView({ kind: "list" });
      }}
      title={title}
      description={description}
      className="md:max-h-[90dvh] md:overflow-y-auto"
    >
      {open && <AccountsBody view={view} setView={setView} />}
    </ResponsiveDialog>
  );
}

function AccountsBody({ view, setView }: { view: View; setView: (view: View) => void }) {
  const [accounts, setAccounts] = useState<ManagedAdmin[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    api.get<ManagedAdmin[]>("/admins").then(
      ({ data }) => active && setAccounts(data),
      (error: unknown) => active && setLoadError(errorMessage(error, "Daftar akun gagal dimuat.")),
    );
    return () => {
      active = false;
    };
  }, [attempt]);

  const saved = (account: ManagedAdmin) => {
    setAccounts((current) => {
      const list = current ?? [];
      return list.some((a) => a.id === account.id)
        ? list.map((a) => (a.id === account.id ? account : a))
        : [...list, account];
    });
    setView({ kind: "list" });
  };
  const back = () => setView({ kind: "list" });

  if (view.kind === "add") return <AddAccountForm onSaved={saved} onCancel={back} />;
  if (view.kind === "reset")
    return <ResetPasswordForm account={view.account} onSaved={saved} onCancel={back} />;
  if (view.kind === "deactivate")
    return <DeactivateConfirm account={view.account} onSaved={saved} onCancel={back} />;

  return (
    <div className="space-y-4">
      {loadError ? (
        <div className="space-y-3">
          <FormFailure message={loadError} />
          <Button
            variant="outline"
            onClick={() => {
              setLoadError(null);
              setAttempt((n) => n + 1);
            }}
          >
            <RotateCw aria-hidden />
            Coba lagi
          </Button>
        </div>
      ) : !accounts ? (
        <div role="status" aria-label="Memuat akun" className="space-y-2">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : (
        <ul className="divide-y rounded-lg border">
          {accounts.map((account) => (
            <AccountRow key={account.id} account={account} onSaved={saved} setView={setView} />
          ))}
        </ul>
      )}
      <div className="flex justify-end">
        <Button onClick={() => setView({ kind: "add" })} disabled={!accounts}>
          <Plus aria-hidden />
          Tambah akun
        </Button>
      </div>
    </div>
  );
}

function AccountRow({
  account,
  onSaved,
  setView,
}: {
  account: ManagedAdmin;
  onSaved: (account: ManagedAdmin) => void;
  setView: (view: View) => void;
}) {
  const me = useAdmin();
  const [busy, setBusy] = useState(false);
  const self = account.id === me.id;

  async function activate() {
    setBusy(true);
    try {
      const { data } = await api.patch<ManagedAdmin>(`/admins/${account.id}`, { active: true });
      toast.success(`Akun @${data.username} aktif lagi`);
      onSaved(data);
    } catch (caught) {
      toast.error(errorMessage(caught, "Akun gagal diaktifkan."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 p-3">
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
          <span className="truncate">{account.name}</span>
          {account.isOwner && <Badge variant="secondary">Owner</Badge>}
          {self && <Badge variant="outline">Anda</Badge>}
          {!account.active && <Badge variant="danger">Nonaktif</Badge>}
        </p>
        <p className="truncate text-xs text-muted-foreground">@{account.username}</p>
      </div>
      {!account.isOwner && (
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setView({ kind: "reset", account })}
            aria-label={`Reset kata sandi @${account.username}`}
          >
            <KeyRound aria-hidden />
            Reset sandi
          </Button>
          <Label className="flex h-11 items-center gap-2 px-1 text-sm font-normal md:h-9">
            <Switch
              checked={account.active}
              disabled={busy}
              onCheckedChange={(checked) =>
                checked ? void activate() : setView({ kind: "deactivate", account })
              }
              aria-label={`Akun @${account.username} aktif`}
            />
            <span aria-hidden>Aktif</span>
          </Label>
        </div>
      )}
    </li>
  );
}

function FormButtons({
  saving,
  onCancel,
  label,
  destructive,
}: {
  saving: boolean;
  onCancel: () => void;
  label: string;
  destructive?: boolean;
}) {
  return (
    <div className="flex justify-end gap-2">
      <Button type="button" variant="outline" disabled={saving} onClick={onCancel}>
        Kembali
      </Button>
      <Button type="submit" variant={destructive ? "destructive" : "default"} disabled={saving}>
        {saving && <LoaderCircle className="animate-spin" aria-hidden />}
        {label}
      </Button>
    </div>
  );
}

function AddAccountForm({
  onSaved,
  onCancel,
}: {
  onSaved: (account: ManagedAdmin) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState<NewAccountDraft>(emptyNewAccount);
  const [errors, setErrors] = useState<NewAccountErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const field = (key: keyof NewAccountDraft) => ({
    id: `new-account-${key}`,
    name: `new-account-${key}`,
    value: draft[key],
    onChange: (event: { target: { value: string } }) =>
      setDraft((current) => ({ ...current, [key]: event.target.value })),
    "aria-invalid": !!errors[key] || undefined,
    "aria-describedby": errors[key] ? `new-account-${key}-error` : undefined,
  });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFailure(null);
    const result = newAccountInput(draft);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      const { data } = await api.post<ManagedAdmin>("/admins", result.input);
      toast.success(`Akun @${data.username} ditambahkan`);
      onSaved(data);
    } catch (caught) {
      setFailure(errorMessage(caught, "Akun gagal ditambahkan. Silakan coba lagi."));
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="new-account-name">Nama</Label>
        <Input {...field("name")} autoComplete="off" placeholder="Mis. Asesor Dicoding" />
        <FieldError id="new-account-name-error" message={errors.name} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="new-account-username">Nama pengguna</Label>
        <Input {...field("username")} autoComplete="off" autoCapitalize="none" />
        <FieldError id="new-account-username-error" message={errors.username} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="new-account-password">Kata sandi</Label>
        <PasswordInput
          {...field("password")}
          autoComplete="new-password"
          placeholder={`Minimal ${MIN_PASSWORD} karakter`}
        />
        <FieldError id="new-account-password-error" message={errors.password} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="new-account-repeat">Ketik ulang kata sandi</Label>
        <PasswordInput {...field("repeat")} autoComplete="new-password" />
        <FieldError id="new-account-repeat-error" message={errors.repeat} />
      </div>
      <FormFailure message={failure} />
      <FormButtons saving={saving} onCancel={onCancel} label="Tambah akun" />
    </form>
  );
}

function ResetPasswordForm({
  account,
  onSaved,
  onCancel,
}: {
  account: ManagedAdmin;
  onSaved: (account: ManagedAdmin) => void;
  onCancel: () => void;
}) {
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [errors, setErrors] = useState<{ password?: string; repeat?: string }>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFailure(null);
    const found = resetPasswordErrors(password, repeat);
    setErrors(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    try {
      const { data } = await api.patch<ManagedAdmin>(`/admins/${account.id}`, { password });
      toast.success(`Kata sandi @${data.username} diganti`);
      onSaved(data);
    } catch (caught) {
      setFailure(errorMessage(caught, "Kata sandi gagal diganti. Silakan coba lagi."));
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <p className="text-sm">
        Akun <span className="font-medium">{account.name}</span>{" "}
        <span className="text-muted-foreground">@{account.username}</span>
      </p>
      <div className="space-y-2">
        <Label htmlFor="reset-password">Kata sandi baru</Label>
        <PasswordInput
          id="reset-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          autoComplete="new-password"
          placeholder={`Minimal ${MIN_PASSWORD} karakter`}
          aria-invalid={!!errors.password || undefined}
          aria-describedby={errors.password ? "reset-password-error" : undefined}
        />
        <FieldError id="reset-password-error" message={errors.password} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="reset-repeat">Ketik ulang kata sandi baru</Label>
        <PasswordInput
          id="reset-repeat"
          value={repeat}
          onChange={(event) => setRepeat(event.target.value)}
          autoComplete="new-password"
          aria-invalid={!!errors.repeat || undefined}
          aria-describedby={errors.repeat ? "reset-repeat-error" : undefined}
        />
        <FieldError id="reset-repeat-error" message={errors.repeat} />
      </div>
      <FormFailure message={failure} />
      <FormButtons saving={saving} onCancel={onCancel} label="Simpan kata sandi" />
    </form>
  );
}

function DeactivateConfirm({
  account,
  onSaved,
  onCancel,
}: {
  account: ManagedAdmin;
  onSaved: (account: ManagedAdmin) => void;
  onCancel: () => void;
}) {
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFailure(null);
    setSaving(true);
    try {
      const { data } = await api.patch<ManagedAdmin>(`/admins/${account.id}`, { active: false });
      toast.success(`Akun @${data.username} dinonaktifkan`);
      onSaved(data);
    } catch (caught) {
      setFailure(errorMessage(caught, "Akun gagal dinonaktifkan. Silakan coba lagi."));
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="text-sm">
        Nonaktifkan <span className="font-medium">{account.name}</span>{" "}
        <span className="text-muted-foreground">@{account.username}</span>? Akun ini langsung keluar
        dari semua perangkat. Riwayat transaksinya tetap tersimpan.
      </p>
      <FormFailure message={failure} />
      <FormButtons saving={saving} onCancel={onCancel} label="Nonaktifkan" destructive />
    </form>
  );
}
