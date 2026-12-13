import { api } from "@/lib/api";
import type { ChatReply } from "@/types/api";

/** Status chatbot; tombol Tanya disembunyikan bila belum diatur di server. */
export async function chatStatus(signal?: AbortSignal) {
  const { data } = await api.get<{ enabled: boolean }>("/public/chat", { signal });
  return data;
}

/** Pertanyaan pelanggan dari halaman publik (kuota per IP). */
export async function askChat(message: string) {
  const { data } = await api.post<ChatReply>("/public/chat", { message });
  return data;
}

/** Pertanyaan kasir yang sudah login (kuota per akun). */
export async function askChatAsStaff(message: string) {
  const { data } = await api.post<ChatReply>("/chat", { message });
  return data;
}
