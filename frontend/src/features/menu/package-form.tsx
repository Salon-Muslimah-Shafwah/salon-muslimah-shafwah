import { useMemo, useState, type FormEvent } from "react";
import { Info, Search } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PACKAGE_COMMISSION } from "@/features/kasir/commission";
import { MoneyInput } from "@/features/kasir/money-input";
import { errorMessage } from "@/lib/errors";
import { cn } from "@/lib/utils";
import type { Category, Treatment, TreatmentPackage } from "@/types/api";
import { savePackage } from "./api";
import {
  draftFromPackage,
  packageInput,
  packageTreatmentOptions,
  priceSummary,
  type PackageDraft,
  type PackageErrors,
} from "./catalog";
import { CategorySelect } from "./category-select";
import { CheckboxCard, FieldError, FormFailure, FormFooter, FormSheet } from "./form-parts";

/** Form tambah/edit paket: nama, harga, isi paket, status aktif. Komisi paket mengikuti R-02. */
export function PackageFormSheet({
  open,
  onOpenChange,
  pack,
  treatments,
  categories,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pack: TreatmentPackage | null;
  treatments: Treatment[];
  categories: Category[];
  onSaved: () => void;
}) {
  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title={pack ? "Edit Paket" : "Tambah Paket"}
      description={pack ? pack.title : "Paket dijual dengan satu harga di Kasir."}
    >
      <PackageForm
        key={pack?.id ?? "new"}
        pack={pack}
        treatments={treatments}
        categories={categories}
        onCancel={() => onOpenChange(false)}
        onSaved={() => {
          onSaved();
          onOpenChange(false);
        }}
      />
    </FormSheet>
  );
}

function PackageForm({
  pack,
  treatments,
  categories,
  onCancel,
  onSaved,
}: {
  pack: TreatmentPackage | null;
  treatments: Treatment[];
  categories: Category[];
  onCancel: () => void;
  onSaved: () => void;
}) {
  const [draft, setDraft] = useState<PackageDraft>(() => draftFromPackage(pack));
  const [errors, setErrors] = useState<PackageErrors>({});
  const [query, setQuery] = useState("");
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const update = (patch: Partial<PackageDraft>) =>
    setDraft((current) => ({ ...current, ...patch }));

  // Daftar pilihan dihitung dari isi awal supaya menu nonaktif yang dicentang tidak hilang saat diklik.
  const options = useMemo(
    () => packageTreatmentOptions(treatments, pack?.items.map((item) => item.treatmentId) ?? []),
    [treatments, pack],
  );
  const term = query.trim().toLowerCase();
  const visible = term
    ? options.filter((treatment) => treatment.title.toLowerCase().includes(term))
    : options;
  const selected = new Set(draft.treatmentIds);

  function toggle(id: string, checked: boolean) {
    update({
      treatmentIds: checked
        ? [...draft.treatmentIds, id]
        : draft.treatmentIds.filter((value) => value !== id),
    });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFailure(null);
    const result = packageInput(draft);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      await savePackage(result.input, pack?.id);
      toast.success(pack ? "Paket berhasil diperbarui" : "Paket berhasil ditambahkan");
      onSaved();
    } catch (caught) {
      setFailure(errorMessage(caught, "Paket gagal disimpan. Silakan coba lagi."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5">
        <div className="space-y-2">
          <Label htmlFor="package-title">Nama paket*</Label>
          <Input
            id="package-title"
            autoComplete="off"
            value={draft.title}
            onChange={(event) => update({ title: event.target.value })}
            aria-invalid={!!errors.title || undefined}
            aria-describedby={errors.title ? "package-title-error" : undefined}
          />
          <FieldError id="package-title-error" message={errors.title} />
        </div>

        <div className="grid gap-5 sm:grid-cols-2 sm:gap-3">
          <div className="space-y-2">
            <Label htmlFor="package-price">Harga paket*</Label>
            <MoneyInput
              id="package-price"
              value={draft.price}
              onValueChange={(price) => update({ price })}
              aria-invalid={!!errors.price || undefined}
              aria-describedby={errors.price ? "package-price-error" : undefined}
            />
            <FieldError id="package-price-error" message={errors.price} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="package-category">Kategori</Label>
            <CategorySelect
              id="package-category"
              categories={categories}
              value={draft.categoryId}
              onChange={(categoryId) => update({ categoryId })}
            />
          </div>
        </div>

        <p className="flex items-start gap-2 rounded-md bg-tone-blue-soft px-3 py-2.5 text-sm text-info">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
          Komisi paket {PACKAGE_COMMISSION}% dari harga paket, sama untuk semua paket (aturan komisi
          R-02).
        </p>

        <fieldset className="space-y-2">
          <legend className="mb-2 flex w-full items-baseline justify-between gap-2 text-sm font-medium">
            Isi paket*
            <span className="text-xs font-normal text-muted-foreground tabular" aria-live="polite">
              {draft.treatmentIds.length} menu dipilih
            </span>
          </legend>
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              type="search"
              aria-label="Cari menu untuk isi paket"
              placeholder="Cari menu…"
              className="pl-9"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <ul
            className={cn(
              "max-h-72 divide-y overflow-y-auto rounded-md border",
              errors.treatmentIds && "border-destructive",
            )}
            aria-describedby={errors.treatmentIds ? "package-items-error" : undefined}
          >
            {visible.map((treatment) => (
              <li key={treatment.id}>
                <label className="flex min-h-11 cursor-pointer items-center gap-3 px-3 py-2 hover:bg-muted/50">
                  <input
                    type="checkbox"
                    className="size-5 shrink-0 accent-primary"
                    checked={selected.has(treatment.id)}
                    onChange={(event) => toggle(treatment.id, event.target.checked)}
                  />
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className="block truncate text-sm font-medium">{treatment.title}</span>
                    <span className="block text-xs text-muted-foreground tabular">
                      {priceSummary(treatment)}
                      {!treatment.active && " · nonaktif"}
                    </span>
                  </span>
                </label>
              </li>
            ))}
            {!visible.length && (
              <li className="px-3 py-6 text-center text-sm text-muted-foreground">
                Menu tidak ditemukan.
              </li>
            )}
          </ul>
          <FieldError id="package-items-error" message={errors.treatmentIds} />
        </fieldset>

        <CheckboxCard
          checked={draft.active}
          onChange={(active) => update({ active })}
          label="Aktif di kasir"
          hint="Paket nonaktif tidak muncul di Kasir. Riwayat transaksinya tetap tersimpan."
        />

        <FormFailure message={failure} />
      </div>
      <FormFooter
        saving={saving}
        submitLabel={pack ? "Simpan Perubahan" : "Simpan Paket"}
        onCancel={onCancel}
      />
    </form>
  );
}
