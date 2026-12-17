import { useState, type FormEvent } from "react";
import { CircleAlert, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { MoneyInput } from "@/features/kasir/money-input";
import { BIRTHDAY_TEMPLATE_NAME } from "@/features/kasir/voucher";
import { useRequest } from "@/hooks/use-request";
import { errorMessage } from "@/lib/errors";
import { loadCatalog } from "@/features/menu/api";
import type { Catalog, DiscountType, VoucherTemplate } from "@/types/api";
import { birthdayTemplate, saveBirthdayTemplate } from "./api";
import { ExcludedMenu } from "./excluded-menu";
import { excludedIds, excludedKeys, excludableMenu } from "./excluded";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

/**
 * Atur nilai voucher ulang tahun (template "Voucher Ulang Tahun"). Keputusan Owner
 * 2026-12-11: 20%, tanpa minimal belanja, 30 hari sejak hari ultah; 2026-12-14: smoothing
 * tidak ikut. Nilainya tetap bisa diubah di sini; voucher yang sudah terbit tidak berubah (server menyimpan snapshot).
 */
export function BirthdayTemplateDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Voucher Ulang Tahun</DialogTitle>
          <DialogDescription>
            Khusus member, sekali setahun. Berlaku mulai hari ulang tahun; tanpa tanggal lahir,
            mulai ulang tahun keanggotaan.
          </DialogDescription>
        </DialogHeader>
        {open && <TemplateLoader onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

async function loadSettings(signal: AbortSignal) {
  const [template, catalog] = await Promise.all([birthdayTemplate(signal), loadCatalog(signal)]);
  return { template, catalog };
}

function TemplateLoader({ onDone }: { onDone: () => void }) {
  const { state, retry } = useRequest("birthday-template", loadSettings);
  if (state.status === "loading")
    return (
      <div className="space-y-3" role="status" aria-label="Memuat pengaturan">
        <Skeleton className="h-11" />
        <Skeleton className="h-11" />
        <Skeleton className="h-11" />
      </div>
    );
  if (state.status === "error")
    return (
      <div className="space-y-3 text-center">
        <p className="text-sm text-muted-foreground">{state.message}</p>
        <Button onClick={retry}>Coba lagi</Button>
      </div>
    );
  return <TemplateForm {...state.data} onDone={onDone} />;
}

function TemplateForm({
  template,
  catalog,
  onDone,
}: {
  template: VoucherTemplate | null;
  catalog: Catalog;
  onDone: () => void;
}) {
  const [type, setType] = useState<DiscountType>(template?.discountType ?? "PERCENTAGE");
  const [value, setValue] = useState<number | null>(template?.discountValue ?? 20);
  const [minimum, setMinimum] = useState<number | null>(template?.minimumTransaction ?? 0);
  const [days, setDays] = useState(String(template?.validityDays ?? 30));
  const [active, setActive] = useState(template?.active ?? true);
  const [menu] = useState(() => excludableMenu(catalog, template));
  const [excluded, setExcluded] = useState(() => excludedKeys(catalog, template));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validity = Number(days);
    if (value === null || value <= 0) return setError("Isi besar diskon.");
    if (type === "PERCENTAGE" && value > 100) return setError("Diskon persen maksimal 100%.");
    if (!Number.isInteger(validity) || validity < 1 || validity > 365)
      return setError("Masa berlaku 1–365 hari.");
    setError(null);
    setSaving(true);
    try {
      await saveBirthdayTemplate(
        {
          name: BIRTHDAY_TEMPLATE_NAME,
          active,
          description: template?.description ?? "Voucher untuk member yang berulang tahun.",
          discountType: type,
          discountValue: value,
          minimumTransaction: minimum ?? 0,
          validityDays: validity,
          appliesToAll: true,
          ...excludedIds(excluded),
        },
        template?.id,
      );
      toast.success("Pengaturan voucher ulang tahun disimpan");
      onDone();
    } catch (caught) {
      setError(errorMessage(caught, "Pengaturan gagal disimpan."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div className="space-y-2">
        <p className="text-sm font-medium">Jenis diskon</p>
        <RadioGroup
          aria-label="Jenis diskon"
          className="grid grid-cols-2 gap-2"
          value={type}
          onValueChange={(next) => {
            if (next === "PERCENTAGE" || next === "FIXED_AMOUNT") setType(next);
          }}
        >
          {(
            [
              ["PERCENTAGE", "Persen (%)"],
              ["FIXED_AMOUNT", "Nominal (Rp)"],
            ] as const
          ).map(([option, label]) => (
            <Label
              key={option}
              htmlFor={`diskon-${option}`}
              className="h-11 px-3 cursor-pointer rounded-md border bg-card transition-colors hover:bg-accent/50 has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-accent"
            >
              <RadioGroupItem id={`diskon-${option}`} value={option} />
              {label}
            </Label>
          ))}
        </RadioGroup>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="tpl-value">Besar diskon</Label>
          {type === "PERCENTAGE" ? (
            <div className="relative">
              <Input
                id="tpl-value"
                inputMode="numeric"
                className="pr-9 tabular"
                value={value ?? ""}
                onChange={(event) => {
                  const digits = event.target.value.replace(/\D/g, "").slice(0, 3);
                  setValue(digits ? Number(digits) : null);
                }}
              />
              <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted-foreground">
                %
              </span>
            </div>
          ) : (
            <MoneyInput id="tpl-value" value={value} onValueChange={setValue} />
          )}
        </div>
        <div className="space-y-2">
          <Label htmlFor="tpl-min">Minimal transaksi</Label>
          <MoneyInput id="tpl-min" value={minimum} onValueChange={setMinimum} />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="tpl-days">Masa berlaku (hari sejak hari ultah)</Label>
        <Input
          id="tpl-days"
          inputMode="numeric"
          className="tabular"
          value={days}
          onChange={(event) => setDays(event.target.value.replace(/\D/g, "").slice(0, 3))}
        />
      </div>
      <ExcludedMenu menu={menu} value={excluded} onChange={setExcluded} />
      <label className="flex cursor-pointer items-center gap-3 rounded-md border bg-card px-4 py-3 transition-colors has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-accent">
        <Checkbox checked={active} onCheckedChange={(checked) => setActive(checked === true)} />
        <span className="text-sm font-medium">Aktif, tawarkan di Kasir</span>
      </label>
      {error && (
        <p role="alert" className="flex items-center gap-2 text-sm text-destructive">
          <CircleAlert className="size-4" aria-hidden />
          {error}
        </p>
      )}
      <DialogFooter>
        <Button type="submit" className="w-full sm:w-auto" disabled={saving}>
          {saving && <LoaderCircle className="animate-spin" aria-hidden />}
          {saving ? "Menyimpan…" : "Simpan Pengaturan"}
        </Button>
      </DialogFooter>
    </form>
  );
}
