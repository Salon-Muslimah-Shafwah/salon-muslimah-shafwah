import { useState, type FormEvent } from "react";
import { Info, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { segmentedGroup, segmentedItem } from "@/components/ui/segmented";
import { MoneyInput } from "@/features/kasir/money-input";
import { errorMessage } from "@/lib/errors";
import { cn } from "@/lib/utils";
import type { Category, Id, Treatment } from "@/types/api";
import { saveService } from "./api";
import {
  COMMISSION_PRESETS,
  draftFromTreatment,
  parseCommission,
  PRICE_TYPES,
  resizePrices,
  serviceInput,
  type ServiceDraft,
  type ServiceErrors,
} from "./catalog";
import { CategorySelect } from "./category-select";
import { CheckboxCard, FieldError, FormFailure, FormFooter, FormSheet } from "./form-parts";

const MAX_OPTIONS = 50;

/** Form tambah/edit menu satuan: nama, kategori, jenis harga, harga, komisi, status aktif. */
export function ServiceFormSheet({
  open,
  onOpenChange,
  treatment,
  categories,
  defaultCategoryId,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  treatment: Treatment | null;
  categories: Category[];
  /** Kategori yang sedang dibuka, dipakai sebagai default menu baru. */
  defaultCategoryId: Id | "";
  onSaved: () => void;
}) {
  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title={treatment ? "Edit Menu" : "Tambah Menu"}
      description={treatment ? treatment.title : "Menu baru langsung muncul di Kasir bila aktif."}
    >
      <ServiceForm
        key={treatment?.id ?? "new"}
        treatment={treatment}
        categories={categories}
        defaultCategoryId={defaultCategoryId}
        onCancel={() => onOpenChange(false)}
        onSaved={() => {
          onSaved();
          onOpenChange(false);
        }}
      />
    </FormSheet>
  );
}

function ServiceForm({
  treatment,
  categories,
  defaultCategoryId,
  onCancel,
  onSaved,
}: {
  treatment: Treatment | null;
  categories: Category[];
  defaultCategoryId: Id | "";
  onCancel: () => void;
  onSaved: () => void;
}) {
  const [draft, setDraft] = useState<ServiceDraft>(() =>
    draftFromTreatment(treatment, defaultCategoryId),
  );
  const [errors, setErrors] = useState<ServiceErrors>({});
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const update = (patch: Partial<ServiceDraft>) =>
    setDraft((current) => ({ ...current, ...patch }));
  const setPrice = (index: number, value: number | null) =>
    update({ prices: draft.prices.map((price, i) => (i === index ? value : price)) });

  const original = treatment?.staffCommissionValue ?? null;
  const commission = parseCommission(draft.commission);
  const commissionChanged =
    !!treatment && commission !== null && !Number.isNaN(commission) && commission !== original;
  const priceHint = PRICE_TYPES.find((type) => type.value === draft.priceType)!.hint;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFailure(null);
    const result = serviceInput(draft);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      await saveService(result.input, treatment?.id);
      toast.success(treatment ? "Menu berhasil diperbarui" : "Menu berhasil ditambahkan");
      onSaved();
    } catch (caught) {
      setFailure(errorMessage(caught, "Menu gagal disimpan. Silakan coba lagi."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5">
        <div className="space-y-2">
          <Label htmlFor="menu-title">Nama menu*</Label>
          <Input
            id="menu-title"
            autoComplete="off"
            value={draft.title}
            onChange={(event) => update({ title: event.target.value })}
            aria-invalid={!!errors.title || undefined}
            aria-describedby={errors.title ? "menu-title-error" : undefined}
          />
          <FieldError id="menu-title-error" message={errors.title} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="menu-category">Kategori</Label>
          <CategorySelect
            id="menu-category"
            categories={categories}
            value={draft.categoryId}
            onChange={(categoryId) => update({ categoryId })}
          />
        </div>

        <fieldset className="space-y-2">
          <legend className="mb-2 text-sm font-medium">Jenis harga</legend>
          <div className={segmentedGroup} role="group" aria-label="Jenis harga">
            {PRICE_TYPES.map((type) => (
              <button
                key={type.value}
                type="button"
                aria-pressed={draft.priceType === type.value}
                className={segmentedItem(draft.priceType === type.value, "flex-1")}
                onClick={() =>
                  update({ priceType: type.value, prices: resizePrices(draft.prices, type.value) })
                }
              >
                {type.label}
              </button>
            ))}
          </div>
          <p className="text-sm text-muted-foreground">{priceHint}</p>
        </fieldset>

        <div className="space-y-2">
          {draft.priceType === "Fixed" && (
            <>
              <Label htmlFor="menu-price-0">Harga*</Label>
              <MoneyInput
                id="menu-price-0"
                value={draft.prices[0]}
                onValueChange={(value) => setPrice(0, value)}
                aria-invalid={(!!errors.prices && !draft.prices[0]) || undefined}
              />
            </>
          )}
          {draft.priceType === "Range" && (
            <div className="grid grid-cols-2 gap-3">
              {(["Minimum", "Maksimum"] as const).map((label, index) => (
                <div key={label} className="space-y-2">
                  <Label htmlFor={`menu-price-${index}`}>{label}*</Label>
                  <MoneyInput
                    id={`menu-price-${index}`}
                    value={draft.prices[index]}
                    onValueChange={(value) => setPrice(index, value)}
                    aria-invalid={!!errors.prices || undefined}
                  />
                </div>
              ))}
            </div>
          )}
          {draft.priceType === "Option" && (
            <>
              <p className="text-sm font-medium">Pilihan harga*</p>
              <ul className="space-y-2">
                {draft.prices.map((price, index) => (
                  <li key={index} className="flex items-center gap-2">
                    <div className="min-w-0 flex-1">
                      <MoneyInput
                        aria-label={`Pilihan harga ${index + 1}`}
                        value={price}
                        onValueChange={(value) => setPrice(index, value)}
                        aria-invalid={(!!errors.prices && !price) || undefined}
                      />
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Hapus pilihan harga ${index + 1}`}
                      disabled={draft.prices.length <= 2}
                      onClick={() => update({ prices: draft.prices.filter((_, i) => i !== index) })}
                    >
                      <Trash2 />
                    </Button>
                  </li>
                ))}
              </ul>
              <Button
                type="button"
                variant="outline"
                disabled={draft.prices.length >= MAX_OPTIONS}
                onClick={() => update({ prices: [...draft.prices, null] })}
              >
                <Plus />
                Tambah pilihan
              </Button>
            </>
          )}
          <FieldError id="menu-price-error" message={errors.prices} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="menu-commission">Komisi stylist*</Label>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-28">
              <Input
                id="menu-commission"
                inputMode="decimal"
                autoComplete="off"
                className="pr-8 tabular"
                value={draft.commission}
                onChange={(event) => update({ commission: event.target.value })}
                aria-invalid={!!errors.commission || undefined}
                aria-describedby={
                  errors.commission ? "menu-commission-error" : "menu-commission-help"
                }
              />
              <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted-foreground">
                %
              </span>
            </div>
            <div className="flex gap-1.5" role="group" aria-label="Tarif cepat">
              {COMMISSION_PRESETS.map((value) => {
                const selected = commission === value;
                return (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => update({ commission: String(value) })}
                    className={cn(
                      "h-11 min-w-12 rounded-md border px-3 text-sm font-medium tabular transition-colors duration-150 md:h-10",
                      selected
                        ? "border-primary bg-primary-soft text-primary"
                        : "bg-card hover:border-foreground/30",
                    )}
                  >
                    {value}%
                  </button>
                );
              })}
            </div>
          </div>
          <FieldError id="menu-commission-error" message={errors.commission} />
          <p id="menu-commission-help" className="text-sm text-muted-foreground">
            Dihitung dari harga normal sebelum diskon.
          </p>
          {commissionChanged && (
            <p className="flex items-start gap-2 rounded-md bg-tone-blue-soft px-3 py-2.5 text-sm text-info">
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
              Tarif baru berlaku untuk transaksi berikutnya. Rekap komisi transaksi lama tetap
              memakai tarif saat transaksi.
            </p>
          )}
        </div>

        <CheckboxCard
          checked={draft.active}
          onChange={(active) => update({ active })}
          label="Aktif di kasir"
          hint="Menu nonaktif tidak muncul di Kasir. Riwayat transaksinya tetap tersimpan."
        />

        <FormFailure message={failure} />
      </div>
      <FormFooter
        saving={saving}
        submitLabel={treatment ? "Simpan Perubahan" : "Simpan Menu"}
        onCancel={onCancel}
      />
    </form>
  );
}
