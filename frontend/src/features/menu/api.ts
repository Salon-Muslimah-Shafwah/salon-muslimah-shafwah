import { api } from "@/lib/api";
import type { Catalog, Category, Id, Treatment, TreatmentPackage } from "@/types/api";
import type { CategoryInput, PackageInput, ServiceInput } from "./catalog";

/** Katalog lengkap untuk Owner, termasuk menu dan paket nonaktif. */
export async function loadCatalog(signal: AbortSignal) {
  const { data } = await api.get<Catalog>("/catalog", { signal });
  return data;
}

async function save<T>(path: string, input: unknown, id?: Id) {
  const { data } = id ? await api.patch<T>(`${path}/${id}`, input) : await api.post<T>(path, input);
  return data;
}

export function saveCategory(input: CategoryInput, id?: Id) {
  return save<Category>("/categories", input, id);
}

export function saveService(input: ServiceInput, id?: Id) {
  return save<Treatment>("/services", input, id);
}

export function savePackage(input: PackageInput, id?: Id) {
  return save<TreatmentPackage>("/packages", input, id);
}
