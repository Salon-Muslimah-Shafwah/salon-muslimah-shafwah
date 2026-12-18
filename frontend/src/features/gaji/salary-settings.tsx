import { useState, type FormEvent } from "react";
import { CircleAlert, LoaderCircle, Pencil, Settings2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { UserAvatar } from "@/components/user-avatar";
import { MoneyInput } from "@/features/kasir/money-input";
import { breakpoints, useMediaQuery } from "@/hooks/use-media-query";
import { errorMessage } from "@/lib/errors";
import { formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Id, PayrollPreviewRow, PayrollSetting } from "@/types/api";
import { savePayrollSetting } from "./api";
import { monthLabel, shiftMonth } from "./salary";
import { MonthPicker } from "@/components/month-picker";
import { Checkbox } from "@/components/ui/checkbox";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";

function settingSummary(setting: PayrollSetting) {
  const parts = [
    `Pokok ${formatRupiah(setting.baseSalary)}`,
    `harian ${formatRupiah(setting.dailySalary)}/hari`,
  ];
  if (setting.fridayBonusEnabled) parts.push(`Jumat ${formatRupiah(setting.fridayBonusAmount)}`);
  if (setting.targetRevenue > 0)
    parts.push(
      `target ${formatRupiah(setting.targetRevenue)} → ${formatRupiah(setting.targetBonusAmount)}`,
    );
  if (setting.quarterlyRewardAmount > 0)
    parts.push(`kuartal ${formatRupiah(setting.quarterlyRewardAmount)}`);
  return parts.join(" · ");
}

/** Tab Pengaturan gaji: satu kartu per stylist dengan ringkasan tarif dan tombol ubah. */
export function SalarySettings({
  rows,
  onEdit,
}: {
  rows: PayrollPreviewRow[];
  onEdit: (id: Id) => void;
}) {
  return (
    <Card
      role="region"
      aria-labelledby="gaji-setting-title"
      className="py-0 gap-0 flex min-w-0 flex-col shadow-xs"
    >
      <div className="border-b px-4 py-3.5 md:px-5">
        <h3 id="gaji-setting-title" className="text-base leading-snug font-semibold">
          Pengaturan gaji per stylist
        </h3>
        <p className="text-xs text-muted-foreground">
          Tarif ini dipakai saat rekap dibuat. Mengubahnya tidak mengubah rekap yang sudah ada.
        </p>
      </div>
      <ul className="divide-y">
        {rows.map((row) => (
          <li key={row.staffId} className="flex items-center gap-3 px-4 py-3 md:px-5">
            <UserAvatar name={row.nama} />
            <div className="min-w-0 flex-1 leading-tight">
              <p className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{row.nama}</span>
                {!row.setting && <Badge variant="warning">Belum diatur</Badge>}
                {!row.active && <Badge variant="secondary">Nonaktif</Badge>}
              </p>
              <p className="mt-1 text-xs text-muted-foreground tabular">
                {row.setting
                  ? settingSummary(row.setting)
                  : "Isi gaji pokok, uang harian dan bonus agar rekap bisa dibuat."}
              </p>
            </div>
            <Button
              variant={row.setting ? "outline" : "default"}
              className="shrink-0"
              aria-label={`${row.setting ? "Ubah" : "Atur"} gaji ${row.nama}`}
              onClick={() => onEdit(row.staffId)}
            >
              {row.setting ? (
                <Pencil data-icon="inline-start" />
              ) : (
                <Settings2 data-icon="inline-start" />
              )}
              {row.setting ? "Ubah" : "Atur"}
            </Button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

type Money = number | null;
type Field =
  | "baseSalary"
  | "dailySalary"
  | "fridayBonusAmount"
  | "targetRevenue"
  | "targetBonusAmount"
  | "quarterlyRewardAmount"
  | "quarterlyRewardStartMonth";

function MoneyField({
  id,
  label,
  help,
  value,
  onChange,
  error,
  disabled,
}: {
  id: string;
  label: string;
  help?: string;
  value: Money;
  onChange: (value: Money) => void;
  error?: string;
  disabled?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <MoneyInput
        id={id}
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        aria-invalid={!!error || undefined}
        aria-describedby={help || error ? `${id}-help` : undefined}
      />
      {(error || help) && (
        <p
          id={`${id}-help`}
          className={cn(
            "flex items-center gap-1.5 text-sm",
            error ? "text-destructive" : "text-muted-foreground",
          )}
        >
          {error && <CircleAlert className="size-4 shrink-0" aria-hidden />}
          {error ?? help}
        </p>
      )}
    </div>
  );
}

function SettingForm({
  row,
  month,
  onCancel,
  onSaved,
}: {
  row: PayrollPreviewRow;
  month: string;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const s = row.setting;
  const [base, setBase] = useState<Money>(s?.baseSalary ?? null);
  const [daily, setDaily] = useState<Money>(s?.dailySalary ?? null);
  const [friday, setFriday] = useState(s?.fridayBonusEnabled ?? false);
  const [fridayAmount, setFridayAmount] = useState<Money>(s?.fridayBonusAmount ?? 0);
  const [target, setTarget] = useState<Money>(s?.targetRevenue ?? 0);
  const [targetBonus, setTargetBonus] = useState<Money>(s?.targetBonusAmount ?? 0);
  const [quarterly, setQuarterly] = useState<Money>(s?.quarterlyRewardAmount ?? 0);
  const [quarterStart, setQuarterStart] = useState(s?.quarterlyRewardStartMonth ?? month);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const required = "Isi nominal (0 bila tidak ada).";
    const next: Partial<Record<Field, string>> = {};
    if (base === null) next.baseSalary = required;
    if (daily === null) next.dailySalary = required;
    if (friday && !fridayAmount) next.fridayBonusAmount = "Isi nominal bonus Jumat.";
    if (target === null) next.targetRevenue = required;
    if ((target ?? 0) > 0 && !targetBonus)
      next.targetBonusAmount = "Isi bonus bila target tercapai.";
    if (quarterly === null) next.quarterlyRewardAmount = required;
    if ((quarterly ?? 0) > 0 && !quarterStart)
      next.quarterlyRewardStartMonth = "Pilih bulan mulai.";
    setErrors(next);
    setFailure(null);
    if (Object.keys(next).length) return;
    setSaving(true);
    try {
      await savePayrollSetting(
        {
          staffId: row.staffId,
          baseSalary: base ?? 0,
          dailySalary: daily ?? 0,
          fridayBonusEnabled: friday,
          fridayBonusAmount: friday ? (fridayAmount ?? 0) : 0,
          targetRevenue: target ?? 0,
          targetBonusAmount: (target ?? 0) > 0 ? (targetBonus ?? 0) : 0,
          quarterlyRewardAmount: quarterly ?? 0,
          quarterlyRewardStartMonth: (quarterly ?? 0) > 0 ? quarterStart : null,
          expenseCategoryId: s?.expenseCategoryId ?? null,
          expenseCategoryName: s?.expenseCategoryName ?? null,
          expenseKind: s?.expenseKind ?? null,
        },
        s?.id,
      );
      toast.success(`Pengaturan gaji ${row.nama} disimpan`);
      onSaved();
    } catch (caught) {
      setFailure(errorMessage(caught, "Pengaturan gagal disimpan. Silakan coba lagi."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5">
        <fieldset className="space-y-4">
          <legend className="mb-3 text-sm font-semibold">Gaji tetap</legend>
          <MoneyField
            id="set-base"
            label="Gaji pokok per bulan"
            value={base}
            onChange={setBase}
            error={errors.baseSalary}
          />
          <MoneyField
            id="set-daily"
            label="Uang harian per hari kerja"
            help="Dikalikan jumlah hari kerja dari absen."
            value={daily}
            onChange={setDaily}
            error={errors.dailySalary}
          />
        </fieldset>

        <fieldset className="space-y-4 border-t pt-5">
          <legend className="sr-only">Bonus</legend>
          <p className="text-sm font-semibold">Bonus</p>
          <label className="flex cursor-pointer items-start gap-3 rounded-md border bg-card px-4 py-3 transition-colors has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-accent">
            <Checkbox
              className="mt-0.5"
              checked={friday}
              onCheckedChange={(checked) => setFriday(checked === true)}
            />
            <span className="text-sm">
              <span className="block font-medium">Bonus Jumat</span>
              <span className="text-muted-foreground">
                Ditambahkan sekali per bulan bila aktif.
              </span>
            </span>
          </label>
          {friday && (
            <MoneyField
              id="set-friday"
              label="Nominal bonus Jumat"
              value={fridayAmount}
              onChange={setFridayAmount}
              error={errors.fridayBonusAmount}
            />
          )}
          <MoneyField
            id="set-target"
            label="Target omzet per bulan"
            help="Omzet dari item yang dikerjakan stylist. Isi 0 bila tidak ada target."
            value={target}
            onChange={setTarget}
            error={errors.targetRevenue}
          />
          <MoneyField
            id="set-target-bonus"
            label="Bonus bila target tercapai"
            value={(target ?? 0) > 0 ? targetBonus : 0}
            onChange={setTargetBonus}
            disabled={!(target ?? 0)}
            error={errors.targetBonusAmount}
          />
          <MoneyField
            id="set-quarter"
            label="Reward kuartal"
            help="Diberikan tiap 3 bulan. Isi 0 bila tidak ada."
            value={quarterly}
            onChange={setQuarterly}
            error={errors.quarterlyRewardAmount}
          />
          {(quarterly ?? 0) > 0 && (
            <div className="space-y-1.5">
              <Label htmlFor="set-quarter-start">Bulan pertama kuartal</Label>
              <MonthPicker
                id="set-quarter-start"
                className="w-full"
                value={quarterStart}
                onChange={setQuarterStart}
                aria-invalid={!!errors.quarterlyRewardStartMonth || undefined}
                aria-describedby="set-quarter-start-help"
              />
              <p
                id="set-quarter-start-help"
                className={cn(
                  "text-sm",
                  errors.quarterlyRewardStartMonth ? "text-destructive" : "text-muted-foreground",
                )}
              >
                {errors.quarterlyRewardStartMonth ??
                  (quarterStart
                    ? `Reward pertama di ${monthLabel(shiftMonth(quarterStart, 2))}, lalu tiap 3 bulan.`
                    : "")}
              </p>
            </div>
          )}
        </fieldset>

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
          ) : (
            "Simpan pengaturan"
          )}
        </Button>
      </div>
    </form>
  );
}

/** Drawer kanan di tablet/laptop, layar penuh di HP (pola form member). */
export function SalarySettingSheet({
  row,
  month,
  onOpenChange,
  onSaved,
}: {
  row: PayrollPreviewRow;
  month: string;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const desktop = useMediaQuery(breakpoints.md);
  return (
    <Sheet open onOpenChange={onOpenChange}>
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
            {row.setting ? "Ubah" : "Atur"} gaji {row.nama}
          </SheetTitle>
          <SheetDescription>
            Rumus: komisi + gaji pokok + uang harian × hari kerja + bonus − kasbon.
          </SheetDescription>
        </SheetHeader>
        <SettingForm
          row={row}
          month={month}
          onCancel={() => onOpenChange(false)}
          onSaved={() => {
            onSaved();
            onOpenChange(false);
          }}
        />
      </SheetContent>
    </Sheet>
  );
}
