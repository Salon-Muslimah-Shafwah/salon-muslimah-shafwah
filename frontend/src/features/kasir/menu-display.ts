import type { MenuItem } from "./pricing";

/**
 * Cara menu ditampilkan di katalog Kasir: nama pendek, keterangan satu baris, dan kelompok
 * kecil. Semuanya diturunkan dari judul, jenis harga, dan kategori, jadi menu baru atau menu
 * yang diganti namanya tetap tampil. Pesanan dan struk tetap memakai judul aslinya.
 */

export type GroupIcon = "scissors" | "spa" | "palette" | "massage" | "body" | "nails" | "makeup";

export interface MenuGroup {
  /** null = tanpa judul kecil. */
  label: string | null;
  icon: GroupIcon | null;
  items: MenuItem[];
}

const isHair = (category: string) => /rambut/i.test(category);

/** Keterangan menu harga tetap. Kuncinya judul huruf kecil; yang tidak terdaftar tampil tanpa keterangan. */
const NOTES: Record<string, string> = {
  "cuci blow dry": "Cuci & blow rapi",
  "gunting rambut": "Potong rapi sesuai model",
  "gunting blow dry": "Potong & blow dry",
  "gunting cuci blow dry": "Paket lengkap potong",
  poni: "Rapikan poni",
  "pijat tangan": "Tambahan Spa A / Creambath A",
};

/** Urutan `match` = urutan kartu di dalam kelompok. */
const GROUPS: {
  category: RegExp;
  groups: { label: string; icon: GroupIcon; match: RegExp[] }[];
}[] = [
  {
    category: /rambut/i,
    groups: [
      {
        label: "Potong & Styling",
        icon: "scissors",
        match: [/^cuci/i, /^gunting rambut/i, /^gunting blow/i, /^gunting/i, /^poni/i, /^catok/i],
      },
      {
        label: "Perawatan & Spa",
        icon: "spa",
        match: [/^creambath (?!anak)/i, /^creambath/i, /^hair ?mask/i, /^hair ?spa/i],
      },
      {
        label: "Pewarnaan & Pelurusan",
        icon: "palette",
        match: [/^cat rambut/i, /^coloring/i, /^bleaching/i, /^smoothing/i],
      },
    ],
  },
  {
    category: /badan/i,
    groups: [
      {
        label: "Pijat & Kerik",
        icon: "massage",
        match: [/^full body massage/i, /^massage/i, /^pijat/i, /^kerik/i],
      },
      {
        label: "Perawatan Tubuh",
        icon: "body",
        match: [/^lulur/i, /^bleaching/i, /^body steam/i, /^ratus/i],
      },
      { label: "Kuku", icon: "nails", match: [/^manicure/i, /^pedicure/i] },
      {
        label: "Rias & Sewa Baju",
        icon: "makeup",
        match: [/^make ?up/i, /^lash/i, /^menyewakan|^sewa/i],
      },
    ],
  },
];

function tidyName(text: string) {
  // Huruf besar di awal kata, kecuali isi kurung: "Creambath Anak (2–7 tahun)".
  const [name, ...rest] = text.split(/(?=\()/);
  return [name.replace(/(^|\s)[a-z]/g, (letter) => letter.toUpperCase()), ...rest]
    .join("")
    .replace(/(\S)\/(\S)/g, "$1 / $2")
    .replace(/(\d)-(\d)/g, "$1–$2");
}

/** "Creambath A Plus Pijat Bahu Dada" → nama "Creambath A", rincian "+ Pijat Bahu & Dada". */
export function splitTitle(title: string): { name: string; detail: string | null } {
  const text = title.trim();
  const parts =
    text.match(/^(.+?),?\s+(plus\s+.+)$/i) ??
    text.match(/^(.+?)\s+(non pijat)$/i) ??
    text.match(/^(.+?),\s*(.+)$/) ??
    // Kurung berisi angka di depan adalah umur, bagian dari nama.
    text.match(/^(.+?)\s*\((?!\d)(.+)\)$/) ??
    // Satu "+" masih nama ("Catok + Vitamin"); dua atau lebih berarti daftar isi.
    text.match(/^(.+?)\s*(\+.+\+.+)$/);
  if (!parts) return { name: tidyName(text), detail: null };
  const detail = parts[2]
    .replace(/^plus\s+/i, "+ ")
    .replace(/\bbahu dada\b/i, "Bahu & Dada")
    .replace(/^mulai dari$/i, "Harga mulai dari");
  return { name: tidyName(parts[1]), detail };
}

/** Keterangan di bawah nama. null bila tidak ada yang perlu ditambahkan. */
export function menuNote(item: MenuItem, category: string): string | null {
  if (item.type === "PACKAGE")
    return item.contents?.map((title) => splitTitle(title).name).join(", ") || null;
  const { detail } = splitTitle(item.title);
  const hair = isHair(category);
  if (item.priceType === "Option" && item.prices.length > 1)
    // Keempat harga menu rambut = ukuran rambut S/M/L/XL di daftar harga Owner.
    return detail ? `${detail} · Ada varian` : hair ? "Ada varian ukuran" : "Ada varian";
  if (item.priceType === "Range")
    return detail ?? (hair ? "Tergantung panjang rambut" : "Harga menyesuaikan");
  return detail ?? NOTES[item.title.trim().toLowerCase()] ?? null;
}

/** Bagi menu satu kategori ke kelompok kecil. Yang belum dikenal masuk "Lainnya" di akhir. */
export function menuGroups(items: MenuItem[], category: string): MenuGroup[] {
  const rules = GROUPS.find((entry) => entry.category.test(category))?.groups ?? [];
  const placed = new Set<MenuItem>();
  const groups = rules
    .map<MenuGroup>(({ label, icon, match }) => {
      const ranked = items
        .map((item) => ({ item, rank: match.findIndex((pattern) => pattern.test(item.title)) }))
        .filter(({ item, rank }) => rank >= 0 && !placed.has(item))
        .sort((a, b) => a.rank - b.rank || a.item.title.localeCompare(b.item.title, "id"));
      for (const { item } of ranked) placed.add(item);
      return { label, icon, items: ranked.map(({ item }) => item) };
    })
    .filter((group) => group.items.length > 0);
  const rest = items.filter((item) => !placed.has(item));
  if (rest.length)
    groups.push({ label: groups.length ? "Lainnya" : null, icon: null, items: rest });
  return groups;
}

/** `term` sudah huruf kecil. Yang tertulis di kartu ikut dicari, bukan hanya judul aslinya. */
export function menuMatches(item: MenuItem, category: string, term: string) {
  return [item.title, splitTitle(item.title).name, menuNote(item, category) ?? ""].some((text) =>
    text.toLowerCase().includes(term),
  );
}
