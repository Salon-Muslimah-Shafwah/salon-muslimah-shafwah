import { api } from "@/lib/api";
import type { CashClosing, CashClosingInput, ClosingDay, Id, Page, Sale } from "@/types/api";

export async function loadClosingDay(date: string, signal?: AbortSignal) {
  const { data } = await api.get<ClosingDay>("/cash-closings", { params: { date }, signal });
  return data;
}

export async function createClosing(date: string, input: CashClosingInput) {
  const { data } = await api.post<CashClosing>("/cash-closings", { date, ...input });
  return data;
}

export async function updateClosing(id: Id, input: CashClosingInput) {
  const { data } = await api.patch<CashClosing>(`/cash-closings/${id}`, input);
  return data;
}

/** Transaksi satu tanggal (maksimal 100, cukup untuk satu hari salon). */
export async function loadDaySales(date: string, signal?: AbortSignal) {
  const { data } = await api.get<Page<Sale>>("/sales", {
    params: { from: date, to: date, limit: 100 },
    signal,
  });
  return data;
}
