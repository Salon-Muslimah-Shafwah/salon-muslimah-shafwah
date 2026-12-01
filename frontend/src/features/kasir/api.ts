import { api } from "@/lib/api";
import type { Catalog, Customer, Page, Staff } from "@/types/api";

export const GENERAL_CUSTOMER_NAME = "Pelanggan Umum";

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
    params: { q: q || undefined, limit: 8 },
    signal,
  });
  return data.data;
}

/** Pelanggan umum adalah baris pelanggan biasa di data sumber (bukan field khusus di API). */
export async function findGeneralCustomer(signal?: AbortSignal) {
  const results = await searchCustomers(GENERAL_CUSTOMER_NAME, signal);
  return (
    results.find((customer) =>
      customer.name.toLowerCase().startsWith(GENERAL_CUSTOMER_NAME.toLowerCase()),
    ) ?? null
  );
}
