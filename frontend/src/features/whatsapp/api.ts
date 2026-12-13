import { api } from "@/lib/api";
import type {
  Id,
  Page,
  WhatsappHistoryItem,
  WhatsappMessage,
  WhatsappOverview,
  WhatsappSettings,
} from "@/types/api";

/** `enabled: false` = gateway tidak diatur di server; aplikasi memakai tombol WhatsApp manual. */
export async function loadWhatsapp(signal?: AbortSignal) {
  const { data } = await api.get<WhatsappOverview | { enabled: false }>("/whatsapp", { signal });
  return data;
}

/** Data URL gambar QR, atau null bila gateway tidak sedang menunggu scan. */
export async function loadQr(signal?: AbortSignal) {
  const { data } = await api.get<{ image: string | null }>("/whatsapp/qr", { signal });
  return data.image;
}

export async function connectWhatsapp() {
  const { data } = await api.post<WhatsappOverview>("/whatsapp/connect", {});
  return data;
}

export async function disconnectWhatsapp() {
  const { data } = await api.post<WhatsappOverview>("/whatsapp/disconnect", {});
  return data;
}

export async function saveWhatsappSettings(settings: WhatsappSettings) {
  const { data } = await api.patch<WhatsappOverview>("/whatsapp/settings", settings);
  return data;
}

export async function sendTestMessage(phoneNumber: string) {
  const { data } = await api.post<WhatsappMessage>("/whatsapp/test", { phoneNumber });
  return data;
}

export type HistoryFilter = "ALL" | "PENDING" | "SENT" | "FAILED" | "SKIPPED";
export const HISTORY_LIMIT = 20;

export async function loadHistory(filter: HistoryFilter, page: number, signal?: AbortSignal) {
  const { data } = await api.get<Page<WhatsappHistoryItem>>("/whatsapp/messages", {
    params: { page, limit: HISTORY_LIMIT, ...(filter === "ALL" ? {} : { status: filter }) },
    signal,
  });
  return data;
}

export async function retryMessage(id: Id) {
  const { data } = await api.post<WhatsappMessage>(`/whatsapp/messages/${id}/retry`, {});
  return data;
}
