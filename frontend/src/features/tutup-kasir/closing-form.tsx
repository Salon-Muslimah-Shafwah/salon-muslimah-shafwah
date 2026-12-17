import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ChevronDown, Info, LoaderCircle, Pencil } from "lucide-react";
import { toast } from "sonner";
import { ResponsiveDialog } from "@/components/responsive-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { segmentedGroup, segmentedItem } from "@/components/ui/segmented";
import { Textarea } from "@/components/ui/textarea";
import { MoneyInput } from "@/features/kasir/money-input";
import { CheckboxCard, FieldError, FormFailure } from "@/features/menu/form-parts";
import { shortDayLabel } from "@/features/reservasi/appointment";
import { useStoredBoolean } from "@/hooks/use-stored-state";
import { errorMessage } from "@/lib/errors";
import { formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { CashClosing, CashClosingInput, ClosingDay, OpeningCashMode } from "@/types/api";
import { createClosing, updateClosing } from "./api";
import {
  cashDifference,
  closingInput,
  closingTime,
  countedCash,
  denominationTotal,
  draftFromClosing,
  draftKey,
  emptyDraft,
  expectedCash,
  FIELD_ORDER,
  signedRupiah,
  STATUS_BADGE,
  STATUS_LABEL,
  statusOf,
  uncheckedMethods,
  type ClosingDraft,
  type DraftErrors,
  type DraftField,
} from "./closing";
import { DaySummary } from "./day-summary";
import { DenominationCounter } from "./denomination-counter";

const card = "rounded-xl border bg-card p-4 shadow-card md:p-5";

function loadDraft(date: string): ClosingDraft | null {
  try {
    const stored = window.localStorage.getItem(draftKey(date));
    if (!stored) return null;
    const value = JSON.parse(stored) as ClosingDraft;
    return typeof value === "object" && value && "openingMode" in value ? value : null;
  } catch {
    return null;
  }
}

function storeDraft(date: string, draft: ClosingDraft | null) {
  try {
    if (draft) window.localStorage.setItem(draftKey(date), JSON.stringify(draft));
    else window.localStorage.removeItem(draftKey(date));
  } catch {
    // Storage tidak tersedia; isian tetap ada selama halaman terbuka.
  }
}

/** Field draf → field galat yang dibersihkan saat diubah. */
const ERROR_FOR: Partial<Record<keyof ClosingDraft, DraftField[]>> = {
  openingMode: ["openingCash"],
  openingCash: ["openingCash", "cashOut"],
  cashOut: ["cashOut", "cashOutNote"],
  cashOutNote: ["cashOutNote"],
  actualCash: ["actualCash", "notes"],
  useCounter: ["actualCash", "notes"],
  counts: ["actualCash", "notes"],
  coins: ["actualCash", "notes"],
  notes: ["notes"],
};

/** Form Tutup Kasir (mockup 14/R6). `editing` terisi saat Koreksi. */
export function ClosingForm({
  data,
  editing,
  onSaved,
  onCancel,
}: {
  data: ClosingDay;
  editing: CashClosing | null;
  onSaved: (closing: CashClosing) => void;
  onCancel: () => void;
}) {
  const canAuto = !!data.lastOpening;
  const [autoPreferred, setAutoPreferred] = useStoredBoolean(
    "shafwah.tutup-kasir.modal-otomatis",
    true,
  );
  const [draft, setDraft] = useState<ClosingDraft>(() => {
    if (editing) return draftFromClosing(editing);
    const stored = loadDraft(data.date);
    const mode: OpeningCashMode = autoPreferred && canAuto ? "AUTO" : "MANUAL";
    if (!stored) return emptyDraft(mode);
    return stored.openingMode === "AUTO" && !canAuto
      ? { ...stored, openingMode: "MANUAL" }
      : stored;
  });
  const [errors, setErrors] = useState<DraftErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState<string[] | null>(null);
  const pending = useRef<CashClosingInput | null>(null);
  // Draf baru disimpan setelah kasir mengubah isian, supaya membuka halaman saja tidak
  // mengunci mode Manual yang terpilih hanya karena Otomatis belum tersedia.
  const touched = useRef(false);

  // Isian tersimpan per tanggal di perangkat ini, menggantikan tombol "Simpan Draf".
  useEffect(() => {
    if (!editing && touched.current) storeDraft(data.date, draft);
  }, [draft, editing, data.date]);

  const update = (patch: Partial<ClosingDraft>) => {
    touched.current = true;
    setDraft((current) => ({ ...current, ...patch }));
    setErrors((current) => {
      const next = { ...current };
      for (const key of Object.keys(patch) as (keyof ClosingDraft)[])
        for (const field of ERROR_FOR[key] ?? []) delete next[field];
      return next;
    });
  };

  const cashSales = data.sales.CASH.total;
  const expected = expectedCash(draft, cashSales, data.lastOpening);
  const actual = countedCash(draft);
  const difference = cashDifference(actual, expected);
  const notesRequired = difference !== null && difference !== 0;
  const nonCash = data.sales.QRIS.count > 0 || data.sales.TRANSFER.count > 0;

  async function save(input: CashClosingInput) {
    setConfirming(null);
    setSaving(true);
    setFailure(null);
    try {
      const saved = editing
        ? await updateClosing(editing.id, input)
        : await createClosing(data.date, input);
      storeDraft(data.date, null);
      toast.success(editing ? "Koreksi tutup kasir disimpan" : "Kasir ditutup", {
        description: `${STATUS_LABEL[saved.status]} · selisih ${signedRupiah(saved.difference)}`,
      });
      onSaved(saved);
    } catch (caught) {
      setFailure(errorMessage(caught, "Tutup kasir gagal disimpan. Silakan coba lagi."));
    } finally {
      setSaving(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFailure(null);
    const result = closingInput(draft, { cashSales, lastOpening: data.lastOpening });
    if (!result.ok) {
      setErrors(result.errors);
      const first = FIELD_ORDER.find((field) => result.errors[field]);
      document.getElementById(`tk-${first}`)?.scrollIntoView({ block: "center" });
      return;
    }
    const unchecked = uncheckedMethods(draft, data.sales);
    if (unchecked.length) {
      pending.current = result.input;
      setConfirming(unchecked);
      return;
    }
    void save(result.input);
  }

  const submitLabel = editing ? "Simpan Koreksi" : "Simpan Tutup Kasir";
  const submitContent = saving ? (
    <>
      <LoaderCircle className="animate-spin" aria-hidden />
      Menyimpan…
    </>
  ) : (
    submitLabel
  );

  return (
    <form
      onSubmit={submit}
      noValidate
      className="grid gap-4 md:gap-5 xl:grid-cols-[minmax(0,11fr)_minmax(0,9fr)] xl:items-start"
    >
      {editing && (
        <p className="flex items-start gap-2 rounded-lg border border-info/30 bg-tone-blue-soft px-4 py-3 text-sm text-info xl:col-span-2">
          <Pencil className="mt-0.5 size-4 shrink-0" aria-hidden />
          Mengoreksi tutup kasir pukul {closingTime(editing.createdAt)}. Penjualan dihitung ulang,
          termasuk transaksi setelah kasir ditutup.
        </p>
      )}
      {/* Ringkasan selebar halaman supaya nominal kartu tidak terpotong di layout dua kolom. */}
      <div className="min-w-0 xl:col-span-2">
        <DaySummary date={data.date} sales={data.sales} />
      </div>

      <div className="min-w-0 space-y-4 md:space-y-5">
        <section aria-labelledby="tk-expected-title" className={card}>
          <h2 id="tk-expected-title" className="font-semibold">
            Kas Seharusnya di Laci
          </h2>
          <div className="mt-4 space-y-4">
            <div id="tk-openingCash" className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-medium">Modal awal</span>
                <div
                  role="group"
                  aria-label="Cara mengisi modal awal"
                  className={cn(segmentedGroup, "shadow-none")}
                >
                  {(["AUTO", "MANUAL"] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      aria-pressed={draft.openingMode === mode}
                      disabled={mode === "AUTO" && !canAuto}
                      className={cn(
                        segmentedItem(draft.openingMode === mode),
                        "disabled:cursor-not-allowed disabled:opacity-50",
                      )}
                      onClick={() => {
                        update({ openingMode: mode });
                        setAutoPreferred(mode === "AUTO");
                      }}
                    >
                      {mode === "AUTO" ? "Otomatis" : "Manual"}
                    </button>
                  ))}
                </div>
              </div>
              {draft.openingMode === "AUTO" && data.lastOpening ? (
                <p className="flex items-center justify-between gap-3 rounded-lg bg-muted/60 px-3 py-2.5">
                  <span className="text-sm text-muted-foreground">
                    Dari tutup kasir {shortDayLabel(data.lastOpening.date)}
                  </span>
                  <span className="font-semibold tabular">
                    {formatRupiah(data.lastOpening.amount)}
                  </span>
                </p>
              ) : (
                <MoneyInput
                  id="tk-opening"
                  aria-label="Modal awal"
                  placeholder="Mis. 200.000"
                  value={draft.openingCash}
                  onValueChange={(value) => update({ openingCash: value })}
                  aria-invalid={!!errors.openingCash || undefined}
                  aria-describedby={errors.openingCash ? "tk-opening-error" : "tk-opening-hint"}
                />
              )}
              {errors.openingCash ? (
                <FieldError id="tk-opening-error" message={errors.openingCash} />
              ) : (
                <p id="tk-opening-hint" className="flex gap-1.5 text-xs text-muted-foreground">
                  <Info className="mt-px size-3.5 shrink-0" aria-hidden />
                  {canAuto
                    ? "Otomatis memakai modal awal dari tutup kasir terakhir. Pilih Manual bila hari ini berbeda."
                    : "Otomatis bisa dipakai setelah tutup kasir pertama tersimpan."}
                </p>
              )}
            </div>

            <Line
              label="Penjualan tunai"
              hint={`${data.sales.CASH.count} transaksi, setelah voucher`}
              value={`+ ${formatRupiah(cashSales)}`}
            />

            <div id="tk-cashOut" className="space-y-2">
              <Label htmlFor="tk-cash-out">
                Kas keluar <span className="font-normal text-muted-foreground">(opsional)</span>
              </Label>
              <MoneyInput
                id="tk-cash-out"
                placeholder="0"
                value={draft.cashOut}
                onValueChange={(value) => update({ cashOut: value })}
                aria-invalid={!!errors.cashOut || undefined}
                aria-describedby={errors.cashOut ? "tk-cash-out-error" : "tk-cash-out-hint"}
              />
              {errors.cashOut ? (
                <FieldError id="tk-cash-out-error" message={errors.cashOut} />
              ) : (
                <p id="tk-cash-out-hint" className="text-xs text-muted-foreground">
                  Uang yang diambil dari laci hari ini, mis. beli perlengkapan atau kasbon.
                </p>
              )}
              {(draft.cashOut ?? 0) > 0 && (
                <div id="tk-cashOutNote" className="space-y-2">
                  <Label htmlFor="tk-cash-out-note">Keterangan kas keluar*</Label>
                  <Input
                    id="tk-cash-out-note"
                    maxLength={500}
                    placeholder="Contoh: beli sabun cuci rambut"
                    value={draft.cashOutNote}
                    onChange={(event) => update({ cashOutNote: event.target.value })}
                    aria-invalid={!!errors.cashOutNote || undefined}
                    aria-describedby={errors.cashOutNote ? "tk-cash-out-note-error" : undefined}
                  />
                  <FieldError id="tk-cash-out-note-error" message={errors.cashOutNote} />
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl bg-primary-soft px-4 py-3.5">
              <span className="text-sm">Modal awal + tunai − kas keluar</span>
              <span className="font-heading text-2xl leading-tight font-bold text-primary tabular md:text-[1.75rem]">
                {expected === null ? "–" : formatRupiah(expected)}
              </span>
            </div>
          </div>
        </section>

        {nonCash && (
          <section aria-labelledby="tk-check-title" className={cn(card, "space-y-3")}>
            <div>
              <h2 id="tk-check-title" className="font-semibold">
                Cocokkan Non-Tunai
              </h2>
              <p className="text-sm text-muted-foreground">
                Centang setelah nominalnya sama dengan notifikasi QRIS atau mutasi m-banking.
              </p>
            </div>
            {data.sales.QRIS.count > 0 && (
              <CheckboxCard
                checked={draft.qrisChecked}
                onChange={(checked) => update({ qrisChecked: checked })}
                label={`QRIS ${formatRupiah(data.sales.QRIS.total)} sudah sesuai notifikasi`}
                hint={draft.qrisChecked ? "Sudah dicek" : "Belum dicek"}
              />
            )}
            {data.sales.TRANSFER.count > 0 && (
              <CheckboxCard
                checked={draft.transferChecked}
                onChange={(checked) => update({ transferChecked: checked })}
                label={`Transfer ${formatRupiah(data.sales.TRANSFER.total)} sudah sesuai mutasi`}
                hint={draft.transferChecked ? "Sudah dicek" : "Belum dicek"}
              />
            )}
          </section>
        )}
      </div>

      <section aria-labelledby="tk-count-title" className={cn(card, "min-w-0 space-y-4")}>
        <h2 id="tk-count-title" className="font-semibold">
          Hitung Uang Fisik
        </h2>
        <div id="tk-actualCash" className="space-y-2">
          <Label htmlFor="tk-actual">Uang di laci*</Label>
          <MoneyInput
            id="tk-actual"
            className="h-14 text-2xl font-semibold md:h-14"
            placeholder="0"
            value={actual}
            readOnly={draft.useCounter}
            onValueChange={(value) => update({ actualCash: value })}
            aria-invalid={!!errors.actualCash || undefined}
            aria-describedby={errors.actualCash ? "tk-actual-error" : undefined}
          />
          {draft.useCounter && (
            <p className="text-xs text-muted-foreground">Terisi dari hitungan pecahan di bawah.</p>
          )}
          <FieldError id="tk-actual-error" message={errors.actualCash} />
        </div>

        <div className="rounded-lg border">
          <button
            type="button"
            aria-expanded={draft.useCounter}
            aria-controls="tk-counter"
            className="flex h-12 w-full items-center justify-between gap-3 px-3 text-sm font-medium"
            onClick={() =>
              update(
                draft.useCounter
                  ? { useCounter: false, actualCash: denominationTotal(draft.counts, draft.coins) }
                  : { useCounter: true },
              )
            }
          >
            Bantu hitung pecahan
            <ChevronDown
              className={cn("size-4 transition-transform", draft.useCounter && "rotate-180")}
              aria-hidden
            />
          </button>
          {draft.useCounter && (
            <div id="tk-counter" className="border-t p-3">
              <DenominationCounter
                counts={draft.counts}
                coins={draft.coins}
                onChange={(counts, coins) => update({ counts, coins })}
              />
            </div>
          )}
        </div>

        <ResultBox difference={difference} />

        <div id="tk-notes" className="space-y-2">
          <Label htmlFor="tk-notes-input">
            {notesRequired ? (
              "Catatan selisih*"
            ) : (
              <>
                Catatan <span className="font-normal text-muted-foreground">(opsional)</span>
              </>
            )}
          </Label>
          <Textarea
            id="tk-notes-input"
            rows={2}
            maxLength={1000}
            placeholder="Contoh: kembalian pelanggan kurang Rp 5.000"
            value={draft.notes}
            onChange={(event) => update({ notes: event.target.value })}
            aria-invalid={!!errors.notes || undefined}
            aria-describedby={errors.notes ? "tk-notes-error" : undefined}
          />
          <FieldError id="tk-notes-error" message={errors.notes} />
        </div>

        <FormFailure message={failure} />

        <div className="hidden gap-2 xl:flex">
          {editing && (
            <Button type="button" variant="outline" size="pos" onClick={onCancel}>
              Batal
            </Button>
          )}
          <Button type="submit" size="pos" className="flex-1" disabled={saving}>
            {submitContent}
          </Button>
        </div>
      </section>

      {/* HP/tablet (satu kolom): tombol simpan menempel di bawah selama form terlihat (RESPONSIVE.md). */}
      <div className="sticky bottom-0 z-10 -mx-4 flex gap-2 border-t bg-card/95 px-4 py-3 backdrop-blur supports-[backdrop-filter]:bg-card/85 md:-mx-6 md:px-6 xl:hidden">
        {editing && (
          <Button type="button" variant="outline" size="pos" onClick={onCancel}>
            Batal
          </Button>
        )}
        <Button type="submit" size="pos" className="flex-1" disabled={saving}>
          {submitContent}
        </Button>
      </div>

      <ResponsiveDialog
        open={!!confirming}
        onOpenChange={(open) => !open && setConfirming(null)}
        title={`${(confirming ?? []).join(" dan ")} belum dicocokkan`}
        description="Tetap simpan tutup kasir? Owner bisa melihat bahwa pencocokan belum dicentang."
      >
        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={() => setConfirming(null)}>
            Cek dulu
          </Button>
          <Button
            type="button"
            onClick={() => pending.current && void save(pending.current)}
            disabled={saving}
          >
            Tetap simpan
          </Button>
        </div>
      </ResponsiveDialog>
    </form>
  );
}

function Line({ label, hint, value }: { label: string; hint: string; value: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span>
        <span className="block text-sm font-medium">{label}</span>
        <span className="block text-xs text-muted-foreground">{hint}</span>
      </span>
      <span className="font-semibold tabular">{value}</span>
    </div>
  );
}

const RESULT_TONE = {
  MATCH: "border-success/30 bg-success/10 text-success",
  SURPLUS: "border-info/30 bg-tone-blue-soft text-info",
  DEFICIT: "border-danger/30 bg-danger/10 text-danger",
} as const;

/** Selisih uang di laci terhadap kas seharusnya: Sesuai / Lebih / Kurang. */
function ResultBox({ difference }: { difference: number | null }) {
  if (difference === null)
    return (
      <p className="rounded-lg border border-dashed px-4 py-3 text-sm text-muted-foreground">
        Selisih muncul setelah modal awal dan uang di laci diisi.
      </p>
    );
  const status = statusOf(difference);
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "flex items-center justify-between gap-3 rounded-lg border px-4 py-3",
        RESULT_TONE[status],
      )}
    >
      <span>
        <span className="block text-sm font-medium">Selisih</span>
        <span className="block text-2xl font-bold tracking-tight tabular">
          {signedRupiah(difference)}
        </span>
      </span>
      <Badge variant={STATUS_BADGE[status]} className="text-sm">
        {STATUS_LABEL[status]}
      </Badge>
    </div>
  );
}
