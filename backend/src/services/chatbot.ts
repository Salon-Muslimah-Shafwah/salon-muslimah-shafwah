import { randomUUID } from "node:crypto";
import { z } from "zod";
import { DomainError } from "../lib/rules.js";

/**
 * Jembatan ke chatbot RAG (repo chatbot-salon, `POST /api/chat`). Token chatbot hanya ada di server;
 * browser cukup memanggil `/public/chat` (pelanggan) atau `/chat` (kasir yang sudah login).
 * Konfigurasi dibaca tiap permintaan supaya bisa diubah lewat env.
 */
const DEFAULT_TIMEOUT_MS = 20_000;
const MAX_ANSWER = 4_000;

const replySchema = z.object({
  answer: z.string().trim().min(1),
  action: z.object({ type: z.string() }).nullish(),
});

export type ChatReply = { answer: string; reservation: boolean };

/** Langkah lain yang disarankan saat chatbot gagal: pelanggan dan kasir punya jalan keluar berbeda. */
const FALLBACK = {
  public: "Silakan isi formulir reservasi atau coba lagi nanti.",
  staff: "Coba lagi sebentar lagi, atau cek harga di Menu & Harga.",
};
export type ChatAudience = keyof typeof FALLBACK;

function config() {
  const url = process.env.CHATBOT_URL?.trim();
  const token = process.env.CHATBOT_TOKEN?.trim();
  if (!url || !token) return null;
  const timeout = Number(process.env.CHATBOT_TIMEOUT_MS);
  return {
    url: url.replace(/\/+$/, ""),
    token,
    timeout: Number.isFinite(timeout) && timeout > 0 ? timeout : DEFAULT_TIMEOUT_MS,
  };
}

export function chatbotStatus() {
  return { enabled: config() !== null };
}

/** Formulir web bisa dibuka tanpa nomor WhatsApp yang valid di layanan RAG. */
function requestsReservation(message: string) {
  const text = message.toLowerCase();
  if (
    /\b(?:batal(?:kan)?|membatalkan|cancel|ubah|mengubah|ganti|reschedule|status)\b/.test(text) ||
    /\b(?:tidak|nggak|gak|ga|enggak|belum)\s+(?:mau|ingin|pengen|pingin|booking|reservasi|buat|bikin)\b/.test(
      text,
    )
  )
    return false;
  return /(?:^|\b(?:mau|ingin|pengen|pingin|hendak|tolong|minta|bisa(?:kah)?|boleh(?:kah)?|cara)\s+)(?:(?:langsung|melakukan)\s+)?(?:booking|reservasi|buat(?:kan)? (?:janji|reservasi)|bikin (?:janji|reservasi)|pesan jadwal)\b/.test(
    text,
  );
}

export async function askChatbot(
  message: string,
  audience: ChatAudience = "public",
  sessionId: string = randomUUID(),
): Promise<ChatReply> {
  function unavailable(reason: string) {
    // Isi pertanyaan tidak ikut dicatat.
    console.error(`chatbot: ${reason}`);
    return new DomainError(`Chatbot sedang tidak bisa dihubungi. ${FALLBACK[audience]}`, 502);
  }

  const settings = config();
  if (!settings) throw new DomainError("Chatbot belum aktif.", 503);
  let response: Response;
  try {
    response = await fetch(`${settings.url}/api/chat`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${settings.token}`,
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify({ message, session_id: `${audience}:${sessionId}` }),
      redirect: "error",
      signal: AbortSignal.timeout(settings.timeout),
    });
  } catch (error) {
    throw unavailable(error instanceof Error ? error.name : "fetch gagal");
  }
  if (!response.ok) throw unavailable(`HTTP ${response.status}`);
  const parsed = replySchema.safeParse(await response.json().catch(() => null));
  if (!parsed.success) throw unavailable("format jawaban tidak dikenal");
  return {
    answer: parsed.data.answer.slice(0, MAX_ANSWER),
    // Chatbot menawarkan form reservasi; di aplikasi diarahkan ke /janji-temu (pelanggan) atau /reservasi (kasir).
    reservation: parsed.data.action?.type === "reservation_form" || requestsReservation(message),
  };
}
