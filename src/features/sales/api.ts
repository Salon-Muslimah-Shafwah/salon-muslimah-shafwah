import { api } from "@/lib/api-client";
import { http } from "@/lib/axios";
import type { z } from "zod";
import type { saleSchema } from "@/lib/validation";
import type { Sale } from "@/types/api";
export function listTransactions() {
  return api.get<Sale[]>("/sales");
}
export function paySale(data: z.infer<typeof saleSchema>) {
  return api.post<Sale>("/sales", data);
}
export function refundTransaction(id: string, reason: string) {
  return api.post<Sale>(`/refund/${id}`, { reason });
}

export async function exportSales() {
  const response = await http.get<Blob>("/export", { responseType: "blob" });
  const url = URL.createObjectURL(response.data);
  const link = document.createElement("a");
  link.href = url;
  link.download = "transaksi-shafwah.csv";
  link.click();
  URL.revokeObjectURL(url);
}
