import { api } from "@/lib/api-client";
import type { z } from "zod";
import type { customerSchema, membershipSchema } from "@/lib/validation";
import type { Customer } from "@/types/api";
export function findCustomers(search = "") {
  return api.get<Customer[]>("/customers", { q: search });
}
export function saveCustomer(data: z.infer<typeof customerSchema>, id?: string) {
  return id
    ? api.patch<Customer>(`/customers/${id}`, data)
    : api.post<Customer>("/customers", data);
}
export function changeMembership(id: string, data: z.infer<typeof membershipSchema>) {
  return api.patch(`/membership/${id}`, data);
}
