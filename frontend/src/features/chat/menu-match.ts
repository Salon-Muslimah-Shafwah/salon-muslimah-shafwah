import { priceLabel, toMenuItems, type MenuItem } from "@/features/kasir/pricing";
import type { Catalog } from "@/types/api";

/**
 * Harga resmi pendamping jawaban chatbot di panel kasir. Chatbot menjawab dari daftar harga
 * miliknya sendiri yang bisa tertinggal, jadi menu yang dibahas dicocokkan ke katalog kasir.
 */

export const HINT_LIMIT = 6;

/** Padanan kata sehari-hari; dipakai untuk pertanyaan dan judul menu. */
const CANONICAL: Record<string, string> = {
  pijat: "massage",
  pijit: "massage",
  potong: "gunting",
  pangkas: "gunting",
  jerawat: "acne",
  berjerawat: "acne",
  jerawatan: "acne",
  warnain: "warna",
  mewarnai: "warna",
  pewarnaan: "warna",
  luluran: "lulur",
  maskeran: "masker",
  manikur: "manicure",
  pedikur: "pedicure",
  krimbat: "creambath",
  creambat: "creambath",
  smooting: "smoothing",
  smothing: "smoothing",
  rias: "makeup",
  sewa: "menyewakan",
};

/** Kata umum: boleh mempersempit hasil, tetapi tidak cukup untuk memunculkan menu sendirian. */
const GENERIC = new Set(
  "rambut wajah full tutup tahun mulai dari dan plus non only simple soft".split(" "),
);

export interface MenuHint {
  items: { key: string; title: string; price: string; contents: string | null }[];
  /** Menu lain yang cocok tetapi tidak ditampilkan. */
  more: number;
  /** Menu atau paket nonaktif yang disebut chatbot. */
  inactive: string[];
}

function normalize(text: string) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\bcream bath\b/g, "creambath")
    .replace(/\bhairspa\b/g, "hair spa")
    .replace(/\bmake up\b/g, "makeup")
    .trim();
}

function words(text: string) {
  const list = normalize(text)
    // "Hair Mask … Non Pijat" justru tanpa pijat.
    .replace(/\bnon pijat\b/g, " ")
    .split(" ")
    .filter(Boolean)
    .map((word) => (word.length > 5 ? word.replace(/nya$/, "") : word))
    .map((word) => CANONICAL[word] ?? word);
  return new Set(list);
}

function isAnchor(word: string) {
  return word.length >= 3 && !GENERIC.has(word);
}

function isStrictSubset(a: string[], b: string[]) {
  return a.length < b.length && a.every((word) => b.includes(word));
}

/** Menu yang katanya ada di pertanyaan; yang lebih umum dari menu lain dibuang. */
function fromQuestion(question: string, items: MenuItem[]) {
  const asked = words(question);
  const found = items
    .map((item) => {
      const title = [...words(item.title)];
      const matched = title.filter((word) => asked.has(word));
      return { item, matched, coverage: matched.length / Math.max(title.length, 1) };
    })
    .filter(({ matched }) => matched.some(isAnchor));
  return found
    .filter((one) => !found.some((other) => isStrictSubset(one.matched, other.matched)))
    .sort((a, b) => b.coverage - a.coverage)
    .map(({ item }) => item);
}

/** Judul satu kata ("Smoothing") terlalu sering disebut sambil lalu untuk dianggap dibahas. */
function mentions(text: string, title: string) {
  const name = normalize(title);
  return name.includes(" ") && ` ${text} `.includes(` ${name} `);
}

export function menuHint(question: string, answer: string, catalog: Catalog): MenuHint {
  const active = toMenuItems(catalog);
  const text = normalize(answer);
  const asked = fromQuestion(question, active);
  const matches = asked.length > 0 ? asked : active.filter((item) => mentions(text, item.title));

  const contents = new Map(
    catalog.packages.map((item) => [
      `p-${item.id}`,
      item.items.map(({ treatment }) => treatment.title).join(" + ") || null,
    ]),
  );
  const activeNames = active.map((item) => ` ${normalize(item.title)} `);
  const inactive = [...catalog.treatments, ...catalog.packages]
    .filter((item) => !item.active && mentions(text, item.title))
    // "Cat Rambut" yang nonaktif adalah bagian dari "Cat Rambut Tutup Uban" yang masih dijual.
    .filter((item) => !activeNames.some((name) => name.includes(` ${normalize(item.title)} `)))
    .map((item) => item.title);

  return {
    items: matches.slice(0, HINT_LIMIT).map((item) => ({
      key: item.key,
      title: item.title,
      price: priceLabel(item),
      contents: contents.get(item.key) ?? null,
    })),
    more: Math.max(matches.length - HINT_LIMIT, 0),
    inactive: [...new Set(inactive)],
  };
}

/** Jawaban menyebut nominal rupiah. */
export function mentionsPrice(answer: string) {
  return /\brp\s?\d/i.test(answer);
}
