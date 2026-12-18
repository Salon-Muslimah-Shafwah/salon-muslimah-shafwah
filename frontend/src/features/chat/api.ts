import { api } from "@/lib/api";
import type { ChatReply } from "@/types/api";

/** Server menunggu chatbot sampai 20 detik; browser harus lebih sabar dari itu. */
const ANSWER_TIMEOUT = 25_000;

/** Status chatbot; tombol Tanya disembunyikan bila belum diatur di server. */
export async function chatStatus(signal?: AbortSignal) {
  const { data } = await api.get<{ enabled: boolean }>("/public/chat", { signal });
  return data;
}

/** Pertanyaan pelanggan dari halaman publik (kuota per IP). */
export async function askChat(message: string, sessionId: string) {
  const { data } = await api.post<ChatReply>(
    "/public/chat",
    { message, sessionId },
    { timeout: ANSWER_TIMEOUT },
  );
  return data;
}

/** Pertanyaan kasir yang sudah login (kuota per akun). */
export async function askChatAsStaff(message: string, sessionId: string) {
  const { data } = await api.post<ChatReply>(
    "/chat",
    { message, sessionId },
    { timeout: ANSWER_TIMEOUT },
  );
  return data;
}
