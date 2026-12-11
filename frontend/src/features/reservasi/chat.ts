/** Logika murni widget "Tanya Shafwah" (tanpa API), supaya bisa dites. */

export const CHAT_MAX_LENGTH = 1000;
/** Transkrip di layar dibatasi supaya halaman tetap ringan. */
export const CHAT_HISTORY_LIMIT = 50;

export const CHAT_SUGGESTIONS = [
  "Jam buka salon?",
  "Berapa harga creambath?",
  "Bisa datang tanpa reservasi?",
];

export type ChatRole = "user" | "bot" | "error";

export interface ChatMessage {
  id: number;
  role: ChatRole;
  text: string;
  /** Chatbot menawarkan reservasi: tampilkan tombol ke formulir di halaman ini. */
  reservation?: boolean;
}

/** Rapikan input pelanggan; string kosong berarti tidak dikirim. */
export function cleanMessage(text: string) {
  return text.trim().slice(0, CHAT_MAX_LENGTH);
}

export function appendMessage(list: ChatMessage[], message: Omit<ChatMessage, "id">) {
  const id = (list.at(-1)?.id ?? 0) + 1;
  return [...list, { ...message, id }].slice(-CHAT_HISTORY_LIMIT);
}

export type TextPart = { kind: "text"; value: string } | { kind: "link"; value: string };

/**
 * Pecah jawaban jadi teks biasa dan tautan http(s). Jawaban tidak pernah dirender sebagai HTML;
 * tanda baca di ujung tautan (titik, koma, kurung tutup) tetap jadi teks.
 */
export function linkParts(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let last = 0;
  for (const match of text.matchAll(/https?:\/\/[^\s<>"']+/g)) {
    let url = match[0];
    const trailing = /[.,;:!?)\]]+$/.exec(url)?.[0] ?? "";
    url = url.slice(0, url.length - trailing.length);
    const start = match.index;
    if (start > last) parts.push({ kind: "text", value: text.slice(last, start) });
    parts.push({ kind: "link", value: url });
    last = start + url.length;
  }
  if (last < text.length) parts.push({ kind: "text", value: text.slice(last) });
  return parts;
}
