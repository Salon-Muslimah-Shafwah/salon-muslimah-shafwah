import { api } from "@/lib/api";
import { phoneSearchTerm } from "@/lib/phone";
import type { Catalog, Customer, Page, Staff } from "@/types/api";

export const GENERAL_CUSTOMER_NAME = "Pelanggan Umum";

/** Pelanggan umum (walk-in tanpa member) dikenali dari namanya; API belum punya penanda khusus. */
export function isGeneralCustomer(customer: Pick<Customer, "name">) {
  return customer.name.toLowerCase().startsWith(GENERAL_CUSTOMER_NAME.toLowerCase());
}

export async function loadKasirData(signal: AbortSignal) {
  const [catalog, staff] = await Promise.all([
    api.get<Catalog>("/catalog", { signal }),
    api.get<Staff[]>("/staff", { signal }),
  ]);
  return {
    catalog: catalog.data,
    staff: staff.data.filter((member) => member.active !== false),
  };
}

export async function searchCustomers(q: string, signal?: AbortSignal) {
  const { data } = await api.get<Page<Customer>>("/customers", {
    params: { q: phoneSearchTerm(q) || undefined, limit: 8 },
    signal,
  });
  return data.data;
}

/** Pelanggan umum adalah baris pelanggan biasa di data sumber (bukan field khusus di API). */
export async function findGeneralCustomer(signal?: AbortSignal) {
  const results = await searchCustomers(GENERAL_CUSTOMER_NAME, signal);
  return results.find(isGeneralCustomer) ?? null;
}

/**
 * Buat baris Pelanggan Umum bila data belum punya (mis. database baru), dengan bentuk yang sama
 * seperti di data sumber: tanpa no. HP dan alamat ("-").
 */
export async function createGeneralCustomer() {
  const { data } = await api.post<Customer>("/customers", {
    name: GENERAL_CUSTOMER_NAME,
    phoneNumber: "-",
    address: "-",
  });
  return data;
}
