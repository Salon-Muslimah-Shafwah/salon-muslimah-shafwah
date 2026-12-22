import { z } from "zod";
import { treatmentPrices, treatmentPriceLabels } from "./rules.js";

/**
 * Menerapkan pricelist dari file (`src/data/pricelist-*.json`) ke katalog. Menu dicocokkan lewat
 * nama, bukan ID, karena ID di tiap database berbeda. Yang tidak ada di pricelist dinonaktifkan,
 * tidak dihapus, supaya riwayat transaksi tetap utuh.
 */
const price = z.number().int().positive();
export const pricelistSchema = z
  .object({
    judul: z.string(),
    berlaku: z.string(),
    sumber: z.string(),
    perlu_konfirmasi: z.array(z.string()),
    menu: z.array(
      z.object({
        nama: z.string().min(1),
        alias: z.array(z.string()).default([]),
        kategori: z.string().min(1),
        jenis: z.enum(["Fixed", "Option", "Range"]),
        harga: z.array(price).min(1),
        label: z.array(z.string()).optional(),
        /** Hanya untuk menu baru; tarif komisi menu yang sudah ada tidak diubah. */
        komisi: z.number().min(0).max(100),
      }),
    ),
    paket: z.array(z.object({ nama: z.string().min(1), harga: price, isi: z.array(z.string()) })),
  })
  .superRefine((list, context) => {
    const issue = (message: string) => context.addIssue({ code: "custom", message });
    const names = list.menu.flatMap((item) => [item.nama, ...item.alias]).map(titleKey);
    if (new Set(names).size < names.length) issue("Nama atau alias menu ganda.");
    if (new Set(list.paket.map((p) => titleKey(p.nama))).size < list.paket.length)
      issue("Nama paket ganda.");
    const titles = new Set(list.menu.map((item) => item.nama));
    for (const item of list.menu) {
      const count = item.harga.length;
      if (item.jenis === "Fixed" && count !== 1) issue(`${item.nama}: harga tetap harus satu.`);
      if (item.jenis === "Range" && (count !== 2 || item.harga[0] >= item.harga[1]))
        issue(`${item.nama}: rentang harus minimum lalu maksimum.`);
      if (item.jenis === "Option" && (count < 2 || new Set(item.harga).size < count))
        issue(`${item.nama}: pilihan harga harus berbeda.`);
      if (item.label && (item.jenis !== "Option" || item.label.length !== count))
        issue(`${item.nama}: label harus sama banyak dengan harga.`);
    }
    for (const pack of list.paket)
      for (const title of pack.isi)
        if (!titles.has(title)) issue(`${pack.nama}: menu "${title}" tidak ada di pricelist.`);
  });
export type Pricelist = z.infer<typeof pricelistSchema>;

export interface CurrentTreatment {
  id: bigint;
  title: string;
  active: boolean;
  priceType: string | null;
  prices: string | null;
  priceLabels: string | null;
}
export interface CurrentPackage {
  id: bigint;
  title: string;
  active: boolean;
  price: number;
  contents: string[];
}

/** "Hair Spa A, Plus Pijat" dan "hair spa a plus pijat" dianggap sama; "+" dan "&" tetap berarti. */
export function titleKey(title: string) {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9+&]+/g, " ")
    .trim();
}

/** Baris yang namanya cocok; yang aktif didahulukan bila judulnya kembar. */
function claim<T extends { title: string; active: boolean }>(
  rows: T[],
  taken: Set<T>,
  names: string[],
) {
  for (const name of names.map(titleKey)) {
    const found = rows
      .filter((row) => !taken.has(row) && titleKey(row.title) === name)
      .sort((a, b) => Number(b.active) - Number(a.active))[0];
    if (found) {
      taken.add(found);
      return found;
    }
  }
  return null;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
function currentPrices(value: string | null) {
  try {
    return treatmentPrices(value);
  } catch {
    return null;
  }
}

export function planPricelist(
  list: Pricelist,
  treatments: CurrentTreatment[],
  packages: CurrentPackage[],
) {
  const takenMenus = new Set<CurrentTreatment>();
  const menus = list.menu.map((item) => {
    const row = claim(treatments, takenMenus, [item.nama, ...item.alias]);
    const changed =
      !row ||
      !row.active ||
      row.title !== item.nama ||
      row.priceType !== item.jenis ||
      !same(currentPrices(row.prices), item.harga) ||
      !same(row.priceLabels ? treatmentPriceLabels(row.priceLabels) : null, item.label ?? null);
    return { item, row, changed };
  });
  const takenPackages = new Set<CurrentPackage>();
  const packs = list.paket.map((item) => {
    const row = claim(packages, takenPackages, [item.nama]);
    const changed =
      !row ||
      !row.active ||
      row.title !== item.nama ||
      row.price !== item.harga ||
      !same([...row.contents].map(titleKey).sort(), item.isi.map(titleKey).sort());
    return { item, row, changed };
  });
  return {
    menus,
    packs,
    retiredMenus: treatments.filter((row) => row.active && !takenMenus.has(row)),
    retiredPackages: packages.filter((row) => row.active && !takenPackages.has(row)),
  };
}
