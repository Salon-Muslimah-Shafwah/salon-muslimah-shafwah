import { formatPriceRange, formatRupiah } from "@/lib/format";
import { sortedOptions } from "@/features/kasir/pricing";
import type { Category, Id, PriceType, Treatment, TreatmentPackage } from "@/types/api";

export const PRICE_TYPES: { value: PriceType; label: string; hint: string }[] = [
  { value: "Fixed", label: "Tetap", hint: "Satu harga untuk semua pelanggan." },
  {
    value: "Option",
    label: "Pilihan",
    hint: "Kasir memilih salah satu harga (mis. per panjang rambut).",
  },
  {
    value: "Range",
    label: "Rentang",
    hint: "Kasir mengisi nominal antara harga minimum dan maksimum.",
  },
];

export const PRICE_TYPE_LABEL: Record<PriceType, string> = {
  Fixed: "Tetap",
  Option: "Pilihan",
  Range: "Rentang",
};

/** Tarif komisi yang sering dipakai di salon (SCRUM-19), untuk chip cepat di form. */
export const COMMISSION_PRESETS = [0, 5, 10, 15] as const;

/** Filter kategori: semua menu, atau menu tanpa kategori. */
export const ALL_CATEGORIES = "semua";
export const UNCATEGORIZED = "tanpa-kategori";

const MAX_PRICES = 50;
const MAX_PACKAGE_ITEMS = 50;
const MAX_MONEY = 2_000_000_000;

const percent = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });

/** "10%" atau "Belum diisi" untuk menu tanpa tarif (perlu review di Rekap Komisi). */
export function commissionLabel(value: number | null) {
  return value === null ? "Belum diisi" : `${percent.format(value)}%`;
}

function bounds(prices: number[]): [number, number] {
  return [Math.min(...prices), Math.max(...prices)];
}

/** Ringkasan harga untuk tabel: "Rp 85.000", "Rp 95.000–290.000", atau "Harga belum diisi". */
export function priceSummary(treatment: Pick<Treatment, "priceType" | "prices">) {
  const prices = treatment.prices ?? [];
  if (!treatment.priceType || !prices.length) return "Harga belum diisi";
  if (treatment.priceType === "Fixed") return formatRupiah(prices[0]);
  const [min, max] = bounds(prices);
  return formatPriceRange(min, max);
}

/** Keterangan kecil di bawah harga: jumlah pilihan, atau "mulai" untuk rentang. */
export function priceDetail(treatment: Pick<Treatment, "priceType" | "prices" | "priceLabels">) {
  const prices = treatment.prices ?? [];
  if (treatment.priceType === "Option" && treatment.priceLabels?.length)
    return treatment.priceLabels.join(" / ");
  if (treatment.priceType === "Option") return `${new Set(prices).size} pilihan harga`;
  if (treatment.priceType === "Range" && prices.length) return "nominal diisi kasir";
  return null;
}

export function categoryKey(categoryId: Id | null) {
  return categoryId ?? UNCATEGORIZED;
}

/** Jumlah menu per kategori, dengan aturan tampil yang sama seperti tabel. */
export function categoryCounts(treatments: Treatment[], showInactive: boolean) {
  const counts = new Map<string, number>([[ALL_CATEGORIES, 0]]);
  for (const treatment of treatments) {
    if (!showInactive && !treatment.active) continue;
    const key = categoryKey(treatment.categoryId);
    counts.set(key, (counts.get(key) ?? 0) + 1);
    counts.set(ALL_CATEGORIES, counts.get(ALL_CATEGORIES)! + 1);
  }
  return counts;
}

function matches(title: string, query: string) {
  const term = query.trim().toLowerCase();
  return !term || title.toLowerCase().includes(term);
}

export function filterTreatments(
  treatments: Treatment[],
  filters: { category: string; query: string; showInactive: boolean },
) {
  return treatments
    .filter(
      (treatment) =>
        (filters.showInactive || treatment.active) &&
        (filters.category === ALL_CATEGORIES ||
          categoryKey(treatment.categoryId) === filters.category) &&
        matches(treatment.title, filters.query),
    )
    .sort((a, b) => Number(b.active) - Number(a.active) || a.title.localeCompare(b.title, "id"));
}

export function filterPackages(
  packages: TreatmentPackage[],
  filters: { query: string; showInactive: boolean },
) {
  return packages
    .filter((pack) => (filters.showInactive || pack.active) && matches(pack.title, filters.query))
    .sort((a, b) => Number(b.active) - Number(a.active) || a.title.localeCompare(b.title, "id"));
}

export function categoryTitle(categories: Category[], categoryId: Id | null) {
  if (!categoryId) return "Tanpa kategori";
  return categories.find((category) => category.id === categoryId)?.title ?? "Tanpa kategori";
}

// ---------------------------------------------------------------------------
// Form menu satuan

export interface ServiceDraft {
  title: string;
  categoryId: Id | "";
  priceType: PriceType;
  /** Fixed: 1 harga, Range: [min, max], Option: daftar pilihan. `null` = belum diisi. */
  prices: (number | null)[];
  /** Nama pilihan harga, sejajar dengan `prices`; hanya dipakai jenis Pilihan. */
  labels: string[];
  /** Teks input komisi (boleh koma desimal); kosong = belum diisi. */
  commission: string;
  active: boolean;
}

export interface ServiceInput {
  title: string;
  active: boolean;
  categoryId: Id | null;
  priceType: PriceType;
  prices: number[];
  priceLabels: string[] | null;
  staffCommissionType: "PERCENTAGE";
  staffCommissionValue: number | null;
}

export type ServiceErrors = Partial<Record<"title" | "prices" | "commission", string>>;

export function draftFromTreatment(
  treatment: Treatment | null,
  categoryId: Id | "" = "",
): ServiceDraft {
  if (!treatment)
    return {
      title: "",
      categoryId,
      priceType: "Fixed",
      prices: [null],
      labels: [],
      commission: "",
      active: true,
    };
  const priceType = treatment.priceType ?? "Fixed";
  return {
    title: treatment.title,
    categoryId: treatment.categoryId ?? "",
    priceType,
    prices: resizePrices(treatment.prices ?? [], priceType),
    labels: treatment.priceLabels ?? [],
    commission:
      treatment.staffCommissionValue === null ? "" : percent.format(treatment.staffCommissionValue),
    active: treatment.active,
  };
}

/** Sesuaikan jumlah kolom harga saat jenis harga diganti, tanpa membuang angka yang sudah diisi. */
export function resizePrices(prices: (number | null)[], priceType: PriceType): (number | null)[] {
  if (priceType === "Fixed") return [prices[0] ?? null];
  if (priceType === "Range") return [prices[0] ?? null, prices[1] ?? null];
  const filled =
    prices.length >= 2 ? prices : [...prices, ...Array<null>(2 - prices.length).fill(null)];
  return filled.slice(0, MAX_PRICES);
}

/** "12,5" → 12.5; kosong → null; selain angka → NaN. */
export function parseCommission(value: string) {
  const text = value.trim().replace(",", ".");
  if (!text) return null;
  return /^\d+(\.\d{1,2})?$/.test(text) ? Number(text) : Number.NaN;
}

function validMoney(value: number | null): value is number {
  return value !== null && Number.isFinite(value) && value > 0 && value <= MAX_MONEY;
}

/** Validasi form menu dan ubah ke payload POST/PATCH /services. */
export function serviceInput(
  draft: ServiceDraft,
): { ok: true; input: ServiceInput } | { ok: false; errors: ServiceErrors } {
  const errors: ServiceErrors = {};
  const title = draft.title.trim();
  if (!title) errors.title = "Isi nama menu.";
  else if (title.length > 255) errors.title = "Nama menu maksimal 255 karakter.";

  let prices: number[] = [];
  let priceLabels: string[] | null = null;
  if (draft.prices.some((price) => !validMoney(price)))
    errors.prices = "Isi semua harga dengan nominal lebih dari Rp 0.";
  else {
    prices = draft.prices as number[];
    if (draft.priceType === "Range" && prices[0] >= prices[1])
      errors.prices = "Harga maksimum harus lebih besar dari harga minimum.";
    if (draft.priceType === "Option") {
      const labels = prices.map((_, index) => draft.labels[index]?.trim() ?? "");
      const named = labels.filter(Boolean).length;
      if (named && named < labels.length)
        errors.prices = "Isi nama semua pilihan harga, atau kosongkan semuanya.";
      else if (new Set(labels).size < named) errors.prices = "Nama pilihan harga tidak boleh sama.";
      else if (named && new Set(prices).size < prices.length)
        errors.prices = "Pilihan yang diberi nama harus punya harga berbeda.";
      const options = sortedOptions(prices, named ? labels : null);
      prices = options.prices;
      priceLabels = options.priceLabels ?? null;
      if (prices.length < 2)
        errors.prices = "Jenis Pilihan butuh minimal 2 harga berbeda. Pakai Tetap bila hanya satu.";
    }
  }

  const commission = parseCommission(draft.commission);
  if (commission === null) errors.commission = "Isi komisi stylist (boleh 0%).";
  else if (Number.isNaN(commission) || commission > 100)
    errors.commission = "Komisi harus angka 0–100, maksimal 2 desimal.";

  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    input: {
      title,
      active: draft.active,
      categoryId: draft.categoryId || null,
      priceType: draft.priceType,
      prices,
      priceLabels,
      staffCommissionType: "PERCENTAGE",
      staffCommissionValue: commission,
    },
  };
}

/**
 * PATCH /services memakai skema lengkap, jadi mengaktifkan/menonaktifkan menu mengirim ulang
 * seluruh data barisnya. Tarif kosong tetap kosong (tidak diubah jadi 0).
 */
export function toggledService(treatment: Treatment, active: boolean): ServiceInput {
  return {
    title: treatment.title,
    active,
    categoryId: treatment.categoryId,
    priceType: treatment.priceType ?? "Fixed",
    prices: treatment.prices ?? [],
    priceLabels: treatment.priceType === "Option" ? (treatment.priceLabels ?? null) : null,
    staffCommissionType: "PERCENTAGE",
    staffCommissionValue: treatment.staffCommissionValue,
  };
}

// ---------------------------------------------------------------------------
// Form paket

export interface PackageDraft {
  title: string;
  price: number | null;
  categoryId: Id | "";
  treatmentIds: Id[];
  active: boolean;
}

export interface PackageInput {
  title: string;
  active: boolean;
  price: number;
  categoryId: Id | null;
  treatmentIds: Id[];
}

export type PackageErrors = Partial<Record<"title" | "price" | "treatmentIds", string>>;

export function draftFromPackage(pack: TreatmentPackage | null): PackageDraft {
  if (!pack) return { title: "", price: null, categoryId: "", treatmentIds: [], active: true };
  return {
    title: pack.title,
    price: pack.price,
    categoryId: pack.categoryId ?? "",
    treatmentIds: pack.items.map((item) => item.treatmentId),
    active: pack.active,
  };
}

export function packageInput(
  draft: PackageDraft,
): { ok: true; input: PackageInput } | { ok: false; errors: PackageErrors } {
  const errors: PackageErrors = {};
  const title = draft.title.trim();
  if (!title) errors.title = "Isi nama paket.";
  else if (title.length > 255) errors.title = "Nama paket maksimal 255 karakter.";
  if (!validMoney(draft.price)) errors.price = "Isi harga paket lebih dari Rp 0.";
  const treatmentIds = [...new Set(draft.treatmentIds)];
  if (!treatmentIds.length) errors.treatmentIds = "Pilih minimal 1 menu untuk isi paket.";
  else if (treatmentIds.length > MAX_PACKAGE_ITEMS)
    errors.treatmentIds = `Isi paket maksimal ${MAX_PACKAGE_ITEMS} menu.`;
  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    input: {
      title,
      active: draft.active,
      price: draft.price!,
      categoryId: draft.categoryId || null,
      treatmentIds,
    },
  };
}

/** Pilihan isi paket: menu aktif, ditambah menu nonaktif yang sudah ada di paket ini. */
export function packageTreatmentOptions(treatments: Treatment[], selected: Id[]) {
  const chosen = new Set(selected);
  return treatments
    .filter((treatment) => treatment.active || chosen.has(treatment.id))
    .sort((a, b) => a.title.localeCompare(b.title, "id"));
}

/** PATCH /packages juga memakai skema lengkap. */
export function toggledPackage(pack: TreatmentPackage, active: boolean): PackageInput {
  return {
    title: pack.title,
    active,
    price: pack.price,
    categoryId: pack.categoryId,
    treatmentIds: pack.items.map((item) => item.treatmentId),
  };
}

// ---------------------------------------------------------------------------
// Form kategori

export interface CategoryInput {
  title: string;
  subTitle: string | null;
  notes: string | null;
}

export function categoryInput(
  draft: { title: string; subTitle: string },
  current: Category | null,
): { ok: true; input: CategoryInput } | { ok: false; error: string } {
  const title = draft.title.trim();
  if (!title) return { ok: false, error: "Isi nama kategori." };
  if (title.length > 255) return { ok: false, error: "Nama kategori maksimal 255 karakter." };
  return {
    ok: true,
    input: { title, subTitle: draft.subTitle.trim() || null, notes: current?.notes ?? null },
  };
}
