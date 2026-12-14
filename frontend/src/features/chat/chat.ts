/** Logika murni panel "Tanya Shafwah" (tanpa API), supaya bisa dites. */

export const CHAT_MAX_LENGTH = 1000;
/** Transkrip di layar dibatasi supaya halaman tetap ringan. */
export const CHAT_HISTORY_LIMIT = 50;

export const CHAT_SUGGESTIONS = [
  "Jam buka salon?",
  "Berapa harga creambath?",
  "Bisa datang tanpa reservasi?",
];

/** Contoh untuk kasir: hal yang biasa ditanyakan pelanggan di meja kasir. */
export const STAFF_SUGGESTIONS = [
  "Berapa harga smoothing?",
  "Wajah berjerawat cocoknya facial apa?",
  "Rambut kering dan kusut bagusnya diapain?",
  "Ada promo apa?",
];

export type ChatRole = "user" | "bot" | "error";

export interface ChatMessage {
  id: number;
  role: ChatRole;
  text: string;
  /** Chatbot menawarkan reservasi: tampilkan tombol menuju formulir. */
  reservation?: boolean;
  /** Pertanyaan yang dijawab pesan bot ini. */
  question?: string;
}

/** Rapikan input; string kosong berarti tidak dikirim. */
export function cleanMessage(text: string) {
  return text.trim().slice(0, CHAT_MAX_LENGTH);
}

export function appendMessage(list: ChatMessage[], message: Omit<ChatMessage, "id">) {
  const id = (list.at(-1)?.id ?? 0) + 1;
  return [...list, { ...message, id }].slice(-CHAT_HISTORY_LIMIT);
}

export type TextPart =
  | { kind: "text"; value: string }
  | { kind: "bold"; value: string }
  | { kind: "link"; label: string; href: string };

/** `[teks](https://…)`, `**tebal**`, atau tautan polos. */
const FORMAT =
  /\[([^\]\n]+)\]\((https?:\/\/[^\s<>"')]+)\)|\*\*([^\s*](?:[^*\n]*[^\s*])?)\*\*|https?:\/\/[^\s<>"']+/g;

/**
 * Pecah jawaban jadi teks biasa, teks tebal, dan tautan http(s). Jawaban tidak pernah dirender
 * sebagai HTML; format Markdown lain tetap tampil sebagai teks. Tanda baca di ujung tautan polos
 * (titik, koma, kurung tutup) tetap jadi teks.
 */
export function answerParts(answer: string): TextPart[] {
  const text = answer.replace(/^[-*] /gm, "• ");
  const parts: TextPart[] = [];
  let last = 0;
  for (const match of text.matchAll(FORMAT)) {
    const [raw, label, href, bold] = match;
    if (match.index > last) parts.push({ kind: "text", value: text.slice(last, match.index) });
    last = match.index + raw.length;
    if (href) parts.push({ kind: "link", label, href });
    else if (bold) parts.push({ kind: "bold", value: bold });
    else {
      const trailing = /[.,;:!?)\]]+$/.exec(raw)?.[0] ?? "";
      const url = raw.slice(0, raw.length - trailing.length);
      parts.push({ kind: "link", label: url, href: url });
      last -= trailing.length;
    }
  }
  if (last < text.length) parts.push({ kind: "text", value: text.slice(last) });
  return parts;
}

/** Buang baris ajakan "Hubungi admin di WhatsApp": di panel kasir, kasirlah adminnya. */
export function withoutAdminLink(answer: string) {
  const text = answer
    .replace(/^\[[^\]\n]*\]\(https:\/\/wa\.me\/[^)\s]*\)[ \t]*$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return text || answer;
}
