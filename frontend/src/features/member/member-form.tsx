import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { CircleAlert, Lock, LoaderCircle, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { PhoneInput } from "@/components/phone-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { breakpoints, useMediaQuery } from "@/hooks/use-media-query";
import { errorMessage } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import { formatPhone } from "@/lib/phone";
import { cn } from "@/lib/utils";
import { voucherLastDay } from "@/features/kasir/voucher";
import type { Customer, SavedCustomer } from "@/types/api";
import { findPhoneOwner, normalizePhone, saveCustomer, type CustomerInput } from "./api";
import { todayJakarta } from "./birthday";
import { birthDateLockedUntil, isMember } from "./membership";
import { DatePicker } from "@/components/date-picker";
import { Checkbox } from "@/components/ui/checkbox";
import { Alert, AlertDescription } from "@/components/ui/alert";

/** Kabari kasir bila voucher ulang tahun langsung terbit karena tanggal lahir/keanggotaan baru. */
export function announceGrantedVoucher(saved: SavedCustomer) {
  if (saved.grantedVoucher)
    toast.success("Voucher ulang tahun langsung aktif", {
      description: `Berlaku s/d ${formatDate(voucherLastDay(saved.grantedVoucher.expiresAt))}.`,
    });
}

type Errors = Partial<Record<"name" | "phoneNumber" | "address" | "birthDate" | "consent", string>>;

/**
 * Form tambah/edit pelanggan. Drawer kanan 440px di tablet/laptop, layar penuh di HP
 * (RESPONSIVE.md §2). Dipakai di halaman Pelanggan dan dari pemilih pelanggan di Kasir.
 */
export function MemberFormSheet({
  open,
  onOpenChange,
  customer,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Isi untuk mode edit. */
  customer?: Customer | null;
  onSaved: (customer: Customer) => void;
}) {
  const desktop = useMediaQuery(breakpoints.md);
  const editing = !!customer;
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={desktop ? "right" : "bottom"}
        className={cn(
          "flex flex-col gap-0 p-0",
          desktop
            ? "data-[side=right]:w-[min(440px,100vw)] data-[side=right]:sm:max-w-none"
            : "rounded-none data-[side=bottom]:h-dvh",
        )}
      >
        <SheetHeader className="border-b px-5 py-4">
          <SheetTitle className="text-lg">
            {editing ? "Edit Data Pelanggan" : "Tambah Pelanggan Baru"}
          </SheetTitle>
          <SheetDescription>
            {editing ? customer.name : "Data pelanggan untuk riwayat kunjungan."}
          </SheetDescription>
        </SheetHeader>
        {open && (
          <MemberForm
            key={customer?.id ?? "new"}
            customer={customer ?? null}
            onCancel={() => onOpenChange(false)}
            onSaved={(saved) => {
              onSaved(saved);
              onOpenChange(false);
            }}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}

function MemberForm({
  customer,
  onCancel,
  onSaved,
}: {
  customer: Customer | null;
  onCancel: () => void;
  onSaved: (customer: Customer) => void;
}) {
  const [name, setName] = useState(customer?.name ?? "");
  const [phone, setPhone] = useState(customer ? formatPhone(customer.phoneNumber) : "");
  const [address, setAddress] = useState(customer?.address ?? "");
  const [birthDate, setBirthDate] = useState(customer?.birthDate ?? "");
  const [consent, setConsent] = useState(!!customer);
  const [member, setMember] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [duplicate, setDuplicate] = useState<Customer | null>(null);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const today = todayJakarta();
  const lockedUntil = customer ? birthDateLockedUntil(customer, today) : null;
  const memberAfterSave = customer ? isMember(customer) : member;
  const birthChanged = birthDate !== (customer?.birthDate ?? "");

  function validate(): Errors {
    const next: Errors = {};
    const digits = normalizePhone(phone);
    if (!name.trim()) next.name = "Isi nama lengkap.";
    if (!digits) next.phoneNumber = "Isi no. HP / WhatsApp.";
    else if (digits.length < 9 || digits.length > 15) next.phoneNumber = "No. HP harus 9–15 digit.";
    if (!address.trim()) next.address = "Isi alamat (wajib untuk data pelanggan).";
    if (birthDate && birthDate > today) next.birthDate = "Tanggal lahir tidak boleh di masa depan.";
    if (!customer && !consent) next.consent = "Minta persetujuan pelanggan terlebih dahulu.";
    return next;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = validate();
    setErrors(next);
    setDuplicate(null);
    setFailure(null);
    if (Object.keys(next).length) return;
    setSaving(true);
    try {
      const owner = await findPhoneOwner(phone, customer?.id);
      if (owner) {
        setDuplicate(owner);
        setErrors({ phoneNumber: `No. HP sudah terdaftar atas nama ${owner.name}.` });
        return;
      }
      const input: CustomerInput = {
        name: name.trim(),
        address: address.trim(),
        phoneNumber: normalizePhone(phone),
        birthDate: birthDate || null,
        ...(customer ? {} : { member }),
      };
      const saved = await saveCustomer(input, customer?.id);
      toast.success(
        customer
          ? "Data pelanggan diperbarui"
          : member
            ? "Member baru berhasil ditambahkan"
            : "Pelanggan berhasil ditambahkan",
      );
      announceGrantedVoucher(saved);
      onSaved(saved);
    } catch (caught) {
      setFailure(errorMessage(caught, "Data pelanggan gagal disimpan. Silakan coba lagi."));
    } finally {
      setSaving(false);
    }
  }

  const fieldError = (key: keyof Errors, id: string) =>
    errors[key] ? (
      <p id={id} className="flex items-center gap-1.5 text-sm text-destructive">
        <CircleAlert className="size-4 shrink-0" aria-hidden />
        {errors[key]}
      </p>
    ) : null;

  return (
    <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5">
        <div className="space-y-2">
          <Label htmlFor="member-name">Nama lengkap*</Label>
          <Input
            id="member-name"
            autoComplete="off"
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-invalid={!!errors.name || undefined}
            aria-describedby={errors.name ? "member-name-error" : undefined}
          />
          {fieldError("name", "member-name-error")}
        </div>

        <div className="space-y-2">
          <Label htmlFor="member-phone">No. HP / WhatsApp*</Label>
          <PhoneInput
            id="member-phone"
            autoComplete="off"
            placeholder="0812-3456-7890"
            value={phone}
            onValueChange={setPhone}
            aria-invalid={!!errors.phoneNumber || undefined}
            aria-describedby={errors.phoneNumber ? "member-phone-error" : undefined}
          />
          {fieldError("phoneNumber", "member-phone-error")}
          {duplicate && (
            <Link
              to={`/member/${duplicate.id}`}
              className="inline-block text-sm font-medium text-primary underline-offset-4 hover:underline"
            >
              Buka profil {duplicate.name}
            </Link>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="member-address">Alamat*</Label>
          <Textarea
            id="member-address"
            rows={2}
            placeholder="Contoh: Susukan, Bojonggede"
            value={address}
            onChange={(event) => setAddress(event.target.value)}
            aria-invalid={!!errors.address || undefined}
            aria-describedby={errors.address ? "member-address-error" : undefined}
          />
          {fieldError("address", "member-address-error")}
        </div>

        <div className="space-y-2">
          <Label htmlFor="member-birth">Tanggal lahir</Label>
          <DatePicker
            id="member-birth"
            max={today}
            value={birthDate}
            disabled={!!lockedUntil}
            onChange={setBirthDate}
            yearDropdown
            placeholder="Pilih tanggal lahir"
            aria-invalid={!!errors.birthDate || undefined}
            aria-describedby="member-birth-help"
          />
          {lockedUntil ? (
            <p
              id="member-birth-help"
              className="flex items-start gap-1.5 text-sm text-muted-foreground"
            >
              <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              Tanggal lahir hanya bisa diubah setahun sekali. Bisa diubah lagi mulai{" "}
              {formatDate(lockedUntil)}.
            </p>
          ) : (
            <p id="member-birth-help" className="text-sm text-muted-foreground">
              Opsional, tapi sangat disarankan untuk voucher ulang tahun member.
              {birthDate &&
                birthChanged &&
                " Periksa lagi: setelah hari ini hanya bisa diubah setahun sekali."}
            </p>
          )}
          {!birthDate && (
            <Alert>
              <TriangleAlert aria-hidden />
              <AlertDescription>
                <span>
                  Tanpa tanggal lahir, {memberAfterSave ? "member ini" : "member"} tidak dapat
                  voucher ulang tahun di hari ultahnya. Voucher baru diberikan setahun setelah jadi
                  member.
                </span>
              </AlertDescription>
            </Alert>
          )}
          {fieldError("birthDate", "member-birth-error")}
        </div>

        {!customer && (
          <label className="flex cursor-pointer items-start gap-3 rounded-md border bg-card px-4 py-3 transition-colors has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-accent">
            <Checkbox
              className="mt-0.5"
              checked={member}
              onCheckedChange={(checked) => setMember(checked === true)}
            />
            <span className="text-sm">
              <span className="block font-medium">Daftarkan sebagai member</span>
              <span className="text-muted-foreground">
                Member mulai hari ini selama masa di Aturan Member, dan berhak voucher ulang tahun.
              </span>
            </span>
          </label>
        )}

        {!customer && (
          <div className="space-y-2">
            <label className="flex cursor-pointer items-start gap-3 rounded-md border bg-card px-4 py-3 transition-colors has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-accent">
              <Checkbox
                className="mt-0.5"
                checked={consent}
                onCheckedChange={(checked) => setConsent(checked === true)}
                aria-invalid={!!errors.consent || undefined}
              />
              <span className="text-sm">
                Pelanggan setuju datanya disimpan untuk riwayat kunjungan dan promo.
              </span>
            </label>
            {fieldError("consent", "member-consent-error")}
          </div>
        )}

        {failure && (
          <Alert variant="destructive" role="alert">
            <CircleAlert aria-hidden />
            <AlertDescription>{failure}</AlertDescription>
          </Alert>
        )}
      </div>

      <div className="flex shrink-0 gap-2 border-t bg-card px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <Button type="button" variant="outline" size="pos" disabled={saving} onClick={onCancel}>
          Batal
        </Button>
        <Button type="submit" size="pos" className="flex-1" disabled={saving}>
          {saving ? (
            <>
              <LoaderCircle className="animate-spin" aria-hidden />
              Menyimpan…
            </>
          ) : customer ? (
            "Simpan Perubahan"
          ) : member ? (
            "Simpan Member"
          ) : (
            "Simpan Pelanggan"
          )}
        </Button>
      </div>
    </form>
  );
}
