import { formatPriceRange } from "@/lib/format";
import type { Catalog, Id, PriceType } from "@/types/api";

export const PACKAGE_GROUP = "paket";

/** Menu yang bisa dijual: treatment satuan atau paket, dengan harga yang sudah dinormalisasi. */
export interface MenuItem {
  key: string;
  type: "SINGLE" | "PACKAGE";
  refId: Id;
  title: string;
  /** ID kategori treatment, atau PACKAGE_GROUP untuk paket. */
  group: string;
  priceType: PriceType;
  prices: number[];
  /** Nama tiap pilihan harga, urut sama dengan `prices`; kosong bila Owner tidak memberi nama. */
  priceLabels?: string[];
  /** Judul menu di dalam paket; hanya untuk PACKAGE. */
  contents?: string[];
}

function validPrices(type: PriceType | null, prices: number[] | null): prices is number[] {
  if (!type || !prices?.length || prices.some((p) => !Number.isFinite(p) || p < 0)) return false;
  if (type === "Fixed") return prices.length === 1;
  if (type === "Range") return prices.length === 2 && prices[0] <= prices[1];
  return true;
}

/** Pilihan harga urut dari termurah tanpa duplikat, dengan namanya (bila ada) tetap berpasangan. */
export function sortedOptions(prices: number[], labels: string[] | null | undefined) {
  const named = labels?.length === prices.length ? labels : null;
  const options = [...new Set(prices)]
    .sort((a, b) => a - b)
    .map((price) => ({ price, label: named?.[prices.indexOf(price)] ?? "" }));
  return {
    prices: options.map((option) => option.price),
    ...(named ? { priceLabels: options.map((option) => option.label) } : {}),
  };
}

/** Nama pilihan untuk harga ini ("S"), atau null. */
export function priceOptionLabel(item: MenuItem, price: number | null) {
  return price === null ? null : item.priceLabels?.[item.prices.indexOf(price)] || null;
}

/** Ubah respons /catalog menjadi daftar menu aktif. Treatment dengan harga rusak tidak ditampilkan. */
export function toMenuItems(catalog: Catalog): MenuItem[] {
  const singles = catalog.treatments
    .filter((t) => t.active && validPrices(t.priceType, t.prices))
    .map<MenuItem>((t) => ({
      key: `t-${t.id}`,
      type: "SINGLE",
      refId: t.id,
      title: t.title,
      group: t.categoryId ?? "",
      priceType: t.priceType!,
      ...(t.priceType === "Option"
        ? sortedOptions(t.prices!, t.priceLabels)
        : { prices: t.prices! }),
    }));
  const packages = catalog.packages
    .filter((p) => p.active)
    .map<MenuItem>((p) => ({
      key: `p-${p.id}`,
      type: "PACKAGE",
      refId: p.id,
      title: p.title,
      group: PACKAGE_GROUP,
      priceType: "Fixed",
      prices: [p.price],
      contents: p.items.map((entry) => entry.treatment.title),
    }));
  return [...singles, ...packages];
}

export function priceBounds(item: MenuItem): [number, number] {
  return [Math.min(...item.prices), Math.max(...item.prices)];
}

export function priceLabel(item: MenuItem) {
  const [min, max] = priceBounds(item);
  return formatPriceRange(min, max);
}

export function priceTag(item: MenuItem) {
  if (item.type === "PACKAGE") return "Paket";
  if (item.priceType === "Range") return "Rentang";
  if (item.priceType === "Option" && item.prices.length > 1) return "Pilihan";
  return null;
}

/** Harga langsung diketahui (Tetap, paket, atau Pilihan dengan satu harga). */
export function defaultPrice(item: MenuItem) {
  if (item.priceType === "Range") return null;
  if (item.priceType === "Option" && item.prices.length > 1) return null;
  return item.prices[0];
}

/** Sama dengan aturan `treatmentPrice` di backend/src/lib/rules.ts. */
export function priceError(item: MenuItem, price: number | null) {
  if (item.priceType === "Range") {
    const [min, max] = priceBounds(item);
    if (price === null) return "Isi nominal harga.";
    if (price < min || price > max) return `Nominal harus ${formatPriceRange(min, max)}.`;
    return null;
  }
  if (price === null || !item.prices.includes(price)) return "Pilih salah satu harga.";
  return null;
}
