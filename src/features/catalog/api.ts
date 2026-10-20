import { api } from "@/lib/api-client";
import type { z } from "zod";
import type { serviceSchema, productSchema } from "@/lib/validation";
import type { Catalog } from "@/types/api";
export function loadCatalog() {
  return api.get<Catalog>("/catalog");
}
export function saveTreatment(data: z.infer<typeof serviceSchema>, id?: string) {
  return id ? api.patch(`/services/${id}`, data) : api.post("/services", data);
}
export function setTreatmentActive(id: string, active: boolean) {
  return api.patch(`/services/${id}`, { active });
}
export function saveRetailProduct(data: z.infer<typeof productSchema>, id?: string) {
  return id ? api.patch(`/products/${id}`, data) : api.post("/products", data);
}
export function changeStock(id: string, amount: number, reason: string) {
  return api.post(`/stock/${id}`, { amount, reason });
}
