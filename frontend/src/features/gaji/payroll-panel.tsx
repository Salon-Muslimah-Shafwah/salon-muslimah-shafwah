import { useState, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router";
import {
  CircleAlert,
  CircleCheck,
  CircleMinus,
  CirclePlus,
  HandCoins,
  Info,
  LoaderCircle,
  Printer,
  Settings2,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { ResponsiveDialog } from "@/components/responsive-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { segmentedGroup, segmentedItem } from "@/components/ui/segmented";
import { UserAvatar } from "@/components/user-avatar";
import { MoneyInput } from "@/features/kasir/money-input";
import { errorMessage } from "@/lib/errors";
import { formatDate, formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { PayrollPreviewRow } from "@/types/api";
import { addPayrollAdjustment, createPayroll, payPayroll } from "./api";
import {
  adjustmentDate,
  daysInMonth,
  PAYMENT_LABEL,
  payrollStatus,
  salaryBreakdown,
  splitBonuses,
  STATUS_BADGE,
  statusLabel,
  type SalaryBreakdown,
} from "./salary";

function Note({ tone, children }: { tone: "info" | "warning" | "success"; children: ReactNode }) {
  const Icon = tone === "success" ? CircleCheck : tone === "warning" ? CircleAlert : Info;
  return (
    <p
      className={cn(
        "flex items-start gap-2 rounded-lg px-3 py-2.5 text-sm",
        tone === "warning" && "bg-tone-amber-soft text-foreground",
        tone === "info" && "bg-tone-blue-soft text-foreground",
        tone === "success" && "bg-success/10 text-foreground",
      )}
    >
      <Icon
        className={cn(
          "mt-0.5 size-4 shrink-0",
          tone === "warning" && "text-warning",
          tone === "info" && "text-info",
          tone === "success" && "text-success",
        )}
        aria-hidden
      />
      <span>{children}</span>
    </p>
  );
}

/** Daftar komponen gaji dengan total; dipakai untuk draf, rekap dan gaji yang sudah dibayar. */
function BreakdownList({ breakdown }: { breakdown: SalaryBreakdown }) {
  return (
    <div className="rounded-lg border">
      <ul className="divide-y text-sm">
        {breakdown.earnings.map((line) => (
          <li key={line.key} className="flex items-start justify-between gap-3 px-3 py-2">
            <span className="min-w-0">
              <span className="block">{line.label}</span>
              {line.detail && (
                <span className="block text-xs text-muted-foreground tabular">{line.detail}</span>
              )}
            </span>
            <span className={cn("shrink-0 tabular", line.amount === 0 && "text-muted-foreground")}>
              {formatRupiah(line.amount)}
            </span>
          </li>
        ))}
        {breakdown.deductions.map((line) => (
          <li key={line.key} className="flex items-start justify-between gap-3 px-3 py-2">
            <span className="min-w-0">
              <span className="block">{line.label}</span>
              <span className="block text-xs text-muted-foreground">
                Potongan{line.detail ? ` · ${line.detail}` : ""}
              </span>
            </span>
            <span className="shrink-0 text-danger tabular">−{formatRupiah(line.amount)}</span>
          </li>
        ))}
      </ul>
      <div className="flex items-center justify-between gap-3 border-t bg-muted/40 px-3 py-2.5 font-semibold">
        <span>Gaji diterima</span>
        <span className="text-base tabular">{formatRupiah(breakdown.total)}</span>
      </div>
    </div>
  );
}

type AdjustmentKind = "bonus" | "deduction";

function AdjustmentForm({
  kind,
  defaultDate,
  onCancel,
  onSubmit,
}: {
  kind: AdjustmentKind;
  defaultDate: string;
  onCancel: () => void;
  onSubmit: (input: {
    title: string;
    amount: number;
    date: string;
    notes: string | null;
  }) => Promise<void>;
}) {
  const [title, setTitle] = useState(kind === "bonus" ? "" : "Kasbon");
  const [amount, setAmount] = useState<number | null>(null);
  const [date, setDate] = useState(defaultDate);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const id = `adj-${kind}`;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim()) return setError("Isi judul.");
    if (!amount) return setError("Isi nominal lebih dari Rp 0.");
    if (!date) return setError("Isi tanggal.");
    setError(null);
    setSaving(true);
    try {
      await onSubmit({ title: title.trim(), amount, date, notes: notes.trim() || null });
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-3 rounded-lg border bg-muted/30 p-3">
      <p className="text-sm font-semibold">
        {kind === "bonus" ? "Tambah bonus" : "Tambah potongan / kasbon"}
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-title`}>Judul</Label>
          <Input
            id={`${id}-title`}
            autoComplete="off"
            placeholder={kind === "bonus" ? "Contoh: Lembur Lebaran" : "Contoh: Kasbon"}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-amount`}>Nominal</Label>
          <MoneyInput id={`${id}-amount`} value={amount} onValueChange={setAmount} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-date`}>Tanggal</Label>
          <Input
            id={`${id}-date`}
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-notes`}>Catatan (opsional)</Label>
          <Input
            id={`${id}-notes`}
            autoComplete="off"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />
        </div>
      </div>
      {error && (
        <p role="alert" className="flex items-center gap-1.5 text-sm text-destructive">
          <CircleAlert className="size-4 shrink-0" aria-hidden />
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" disabled={saving} onClick={onCancel}>
          Batal
        </Button>
        <Button type="submit" disabled={saving}>
          {saving && <LoaderCircle data-icon="inline-start" className="animate-spin" />}
          Simpan
        </Button>
      </div>
    </form>
  );
}

/**
 * Panel gaji satu stylist untuk satu bulan: isi hari kerja dan buat rekap (draf), tambah bonus atau
 * kasbon lalu bayar (direkap), atau lihat rincian dan cetak slip (dibayar).
 */
export function PayrollPanel({
  row,
  month,
  monthLabel,
  finished,
  today,
  onOpenChange,
  onChanged,
  onSlip,
  onSettings,
}: {
  row: PayrollPreviewRow;
  month: string;
  monthLabel: string;
  finished: boolean;
  today: string;
  onOpenChange: (open: boolean) => void;
  onChanged: () => void;
  onSlip: () => void;
  onSettings: () => void;
}) {
  const status = payrollStatus(row);
  const maxDays = daysInMonth(month);
  const [days, setDays] = useState(String(row.draft?.workDays ?? row.hariBertransaksi));
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [adjusting, setAdjusting] = useState<AdjustmentKind | null>(null);
  const [method, setMethod] = useState<"CASH" | "TRANSFER">("CASH");
  const [confirming, setConfirming] = useState(false);

  const workDays = Number(days);
  const daysValid =
    days !== "" && Number.isInteger(workDays) && workDays >= 0 && workDays <= maxDays;
  const breakdown = salaryBreakdown(row, status === "draft" && daysValid ? workDays : undefined);
  const snapshot = row.payroll ? splitBonuses(row.payroll.bonuses).komisi : null;

  async function run(action: () => Promise<void>, success: string) {
    setBusy(true);
    setFailure(null);
    try {
      await action();
      toast.success(success);
      onChanged();
    } catch (caught) {
      setFailure(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  const komisiLink = `/komisi?dari=${month}-01&sampai=${month}-${String(maxDays).padStart(2, "0")}&stylist=${row.staffId}`;

  return (
    <ResponsiveDialog
      open
      onOpenChange={onOpenChange}
      title={`Gaji ${row.nama}`}
      description={`${monthLabel} · ${statusLabel(status, row.payroll)}`}
      hideHeader
      className="max-h-[90dvh] overflow-y-auto sm:max-w-lg"
    >
      <div className="space-y-4">
        <div className="flex items-center gap-3 pr-8">
          <UserAvatar name={row.nama} />
          <div className="min-w-0 flex-1 leading-tight">
            <p className="flex flex-wrap items-center gap-2">
              <span className="text-lg font-semibold">Gaji {row.nama}</span>
              <Badge variant={STATUS_BADGE[status].variant}>
                {statusLabel(status, row.payroll)}
              </Badge>
            </p>
            <p className="mt-1 text-sm text-muted-foreground tabular">
              {monthLabel} · {row.item} item · omzet {formatRupiah(row.omzet)}
            </p>
          </div>
        </div>

        {status === "unset" && (
          <>
            <Note tone="warning">
              Gaji {row.nama} belum diatur. Isi gaji pokok, uang harian dan bonusnya dulu, lalu
              rekap gaji bisa dibuat. Komisi bulan ini: {formatRupiah(row.komisi)}.
            </Note>
            <Button className="w-full" onClick={onSettings}>
              <Settings2 data-icon="inline-start" />
              Atur gaji {row.nama}
            </Button>
          </>
        )}

        {status === "draft" && breakdown && (
          <>
            <div className="space-y-1.5">
              <Label htmlFor="gaji-hari">Hari kerja</Label>
              <div className="flex items-center gap-2">
                <Input
                  id="gaji-hari"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={maxDays}
                  className="w-24 tabular"
                  value={days}
                  onChange={(event) => setDays(event.target.value)}
                  aria-invalid={!daysValid || undefined}
                  aria-describedby="gaji-hari-help"
                />
                <span className="text-sm text-muted-foreground">hari</span>
                {daysValid && workDays !== row.hariBertransaksi && (
                  <Button
                    variant="link"
                    className="px-1"
                    onClick={() => setDays(String(row.hariBertransaksi))}
                  >
                    Pakai {row.hariBertransaksi} hari
                  </Button>
                )}
              </div>
              <p id="gaji-hari-help" className="text-sm text-muted-foreground">
                {daysValid
                  ? `Saran dari ${row.hariBertransaksi} hari bertransaksi. Sesuaikan dengan absen fingerprint.`
                  : `Isi angka 0–${maxDays}.`}
              </p>
            </div>
            <BreakdownList breakdown={breakdown} />
            {!finished && (
              <Note tone="warning">
                {monthLabel} belum selesai, jadi komisi masih bisa bertambah. Sebaiknya rekap dibuat
                setelah tutup bulan.
              </Note>
            )}
            {row.perluReview > 0 && (
              <Note tone="warning">
                {row.perluReview} item belum punya tarif komisi (ditahan Rp 0).{" "}
                <Link to={komisiLink} className="font-medium underline underline-offset-4">
                  Periksa di Rekap Komisi
                </Link>{" "}
                sebelum membuat rekap.
              </Note>
            )}
            <Note tone="info">
              Saat rekap dibuat, server menghitung ulang semua komponen dan mengunci komisi. Setelah
              itu bonus dan kasbon bisa ditambahkan.
            </Note>
          </>
        )}

        {(status === "recorded" || status === "paid") && breakdown && row.payroll && (
          <>
            {status === "paid" && row.payroll.paidAt && (
              <Note tone="success">
                Dibayar {formatDate(row.payroll.paidAt)}
                {row.payroll.paymentMethod && ` · ${PAYMENT_LABEL[row.payroll.paymentMethod]}`}.
                Sudah tercatat sebagai pengeluaran gaji.
              </Note>
            )}
            <BreakdownList breakdown={breakdown} />
            {snapshot !== null && snapshot !== row.komisi && (
              <Note tone="info">
                Komisi terbaru di Rekap Komisi {formatRupiah(row.komisi)}. Rekap ini memakai{" "}
                {formatRupiah(snapshot)} yang dikunci saat rekap dibuat.
              </Note>
            )}
            {status === "recorded" && (
              <>
                {adjusting ? (
                  <AdjustmentForm
                    key={adjusting}
                    kind={adjusting}
                    defaultDate={adjustmentDate(month, today)}
                    onCancel={() => setAdjusting(null)}
                    onSubmit={async (input) => {
                      await addPayrollAdjustment(row.payroll!.id, adjusting, input);
                      toast.success(
                        adjusting === "bonus" ? "Bonus ditambahkan" : "Potongan ditambahkan",
                      );
                      setAdjusting(null);
                      onChanged();
                    }}
                  />
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <Button variant="outline" onClick={() => setAdjusting("bonus")}>
                      <CirclePlus data-icon="inline-start" />
                      Tambah bonus
                    </Button>
                    <Button variant="outline" onClick={() => setAdjusting("deduction")}>
                      <CircleMinus data-icon="inline-start" />
                      Tambah kasbon
                    </Button>
                  </div>
                )}
                <div className="space-y-2 border-t pt-4">
                  <p className="text-sm font-semibold">Metode bayar</p>
                  <div className={segmentedGroup} role="group" aria-label="Metode bayar">
                    {(["CASH", "TRANSFER"] as const).map((value) => (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={method === value}
                        className={segmentedItem(method === value, "flex-1")}
                        onClick={() => {
                          setMethod(value);
                          setConfirming(false);
                        }}
                      >
                        {PAYMENT_LABEL[value]}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </>
        )}

        {failure && (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-md bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
          >
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            {failure}
          </p>
        )}

        {status === "draft" && breakdown && (
          <Button
            size="pos"
            className="w-full"
            disabled={busy || !daysValid}
            onClick={() =>
              void run(async () => {
                await createPayroll(row.staffId, month, workDays);
              }, `Rekap gaji ${row.nama} dibuat`)
            }
          >
            {busy ? (
              <LoaderCircle className="animate-spin" aria-hidden />
            ) : (
              <HandCoins aria-hidden />
            )}
            Buat rekap gaji · {formatRupiah(breakdown.total)}
          </Button>
        )}

        {status === "recorded" && breakdown && row.payroll && (
          <div className="space-y-2">
            {confirming ? (
              <div className="space-y-3 rounded-lg border border-primary/30 bg-primary-soft/40 p-3">
                <p className="text-sm">
                  Bayar <span className="font-semibold">{formatRupiah(breakdown.total)}</span> ke{" "}
                  {row.nama} secara {PAYMENT_LABEL[method].toLowerCase()}? Pembayaran dicatat
                  sebagai pengeluaran dan rekap tidak bisa diubah lagi.
                </p>
                <div className="flex justify-end gap-2">
                  <Button variant="outline" disabled={busy} onClick={() => setConfirming(false)}>
                    Batal
                  </Button>
                  <Button
                    disabled={busy}
                    onClick={() =>
                      void run(async () => {
                        await payPayroll(row.payroll!.id, method);
                        setConfirming(false);
                      }, `Gaji ${row.nama} dibayar`)
                    }
                  >
                    {busy && <LoaderCircle data-icon="inline-start" className="animate-spin" />}
                    Ya, bayar
                  </Button>
                </div>
              </div>
            ) : (
              <Button
                size="pos"
                className="w-full"
                disabled={busy || !!adjusting}
                onClick={() => setConfirming(true)}
              >
                <Wallet aria-hidden />
                Bayar gaji · {formatRupiah(breakdown.total)}
              </Button>
            )}
            <Button variant="outline" className="w-full" onClick={onSlip}>
              <Printer data-icon="inline-start" />
              Cetak slip gaji
            </Button>
          </div>
        )}

        {status === "paid" && (
          <Button size="pos" className="w-full" onClick={onSlip}>
            <Printer aria-hidden />
            Cetak slip gaji
          </Button>
        )}
      </div>
    </ResponsiveDialog>
  );
}
