import type { Range } from "@/features/dashboard/period";
import { api } from "@/lib/api";
import type { CommissionReport, Id } from "@/types/api";

export async function getCommissions(range: Range, staffId: Id | null, signal?: AbortSignal) {
  const { data } = await api.get<CommissionReport>("/reports/commissions", {
    params: staffId ? { ...range, staffId } : range,
    signal,
  });
  return data;
}

/** Unduh CSV item komisi lewat axios (cookie sesi ikut), lalu simpan sebagai file. */
export async function downloadCommissionCsv(range: Range) {
  const { data } = await api.get<Blob>("/reports/commissions/export", {
    params: range,
    responseType: "blob",
    timeout: 60000,
  });
  const url = URL.createObjectURL(data);
  const link = document.createElement("a");
  link.href = url;
  link.download = `komisi-shafwah-${range.from}_${range.to}.csv`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
