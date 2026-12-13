import { api } from "@/lib/api";
import type { Id, Staff } from "@/types/api";
import type { StylistInput } from "./stylist";

/** Semua stylist, termasuk yang nonaktif. */
export async function loadStylists(signal: AbortSignal) {
  const { data } = await api.get<Staff[]>("/staff", { signal });
  return data;
}

export async function saveStylist(input: StylistInput, id?: Id) {
  const { data } = id
    ? await api.patch<Staff>(`/staff/${id}`, input)
    : await api.post<Staff>("/staff", input);
  return data;
}
