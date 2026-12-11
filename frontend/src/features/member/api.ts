import { api } from "@/lib/api";
import { phoneSearchTerm } from "@/lib/phone";
import { BIRTHDAY_TEMPLATE_NAME } from "@/features/kasir/voucher";
import type {
  Category,
  Customer,
  CustomerDetail,
  BirthdayVoucherStatus,
  CustomerSegments,
  Id,
  MemberVoucher,
  MembershipFilter,
  MembershipSettings,
  Page,
  SavedCustomer,
  TreatmentHistoryItem,
  TreatmentHistoryPage,
  VoucherTemplate,
  VoucherTemplateInput,
} from "@/types/api";
import { isBirthdayUpcoming, upcomingMonths } from "./birthday";

export const MEMBER_PAGE_SIZE = 20;

export interface CustomerInput {
  name: string;
  address: string;
  phoneNumber: string;
  birthDate: string | null;
  /** Hanya saat menambah: langsung jadikan member mulai hari ini. */
  member?: boolean;
}

export async function listCustomers(
  params: { q?: string; page: number; membership?: MembershipFilter },
  signal?: AbortSignal,
) {
  const { data } = await api.get<Page<Customer>>("/customers", {
    params: {
      q: (params.q && phoneSearchTerm(params.q)) || undefined,
      page: params.page,
      limit: MEMBER_PAGE_SIZE,
      membership: params.membership,
    },
    signal,
  });
  return data;
}

/** Jumlah pelanggan per status keanggotaan hari ini (default: member yang masih berlaku). */
export async function countMembers(signal?: AbortSignal, membership: MembershipFilter = "active") {
  const { data } = await api.get<Page<Customer>>("/customers", {
    params: { membership, limit: 1 },
    signal,
  });
  return data.total;
}

export async function membershipSettings(signal?: AbortSignal) {
  const { data } = await api.get<MembershipSettings>("/membership/settings", { signal });
  return data;
}

export async function saveMembershipSettings(input: MembershipSettings) {
  const { data } = await api.patch<MembershipSettings>("/membership/settings", input);
  return data;
}

/** Perpanjang member yang masih berlaku; `currentUntil` mencegah perpanjangan ganda. */
export async function renewMembership(id: Id, currentUntil: string) {
  const { data } = await api.post<Customer>(`/customers/${id}/membership/renew`, {
    currentUntil,
  });
  return data;
}

/** Jadikan member (atau mulai lagi setelah berakhir) mulai hari ini; voucher ultah bisa langsung terbit. */
export async function startMembership(id: Id) {
  const { data } = await api.post<SavedCustomer>(`/customers/${id}/membership`, {});
  return data;
}

export async function endMembership(id: Id) {
  const { data } = await api.delete<Customer>(`/customers/${id}/membership`, { data: {} });
  return data;
}

export async function birthdayVoucherStatus(id: Id, signal?: AbortSignal) {
  const { data } = await api.get<BirthdayVoucherStatus>(`/customers/${id}/birthday-voucher`, {
    signal,
  });
  return data;
}

/** Terbitkan voucher ulang tahun di masa voucher (server memeriksa aturan). */
export async function issueBirthdayVoucher(id: Id) {
  const { data } = await api.post<MemberVoucher>(`/customers/${id}/birthday-voucher`, {});
  return data;
}

/** Segmen RFM semua member yang datang dalam 180 hari terakhir (SCRUM-24). */
export async function getSegments(signal?: AbortSignal) {
  const { data } = await api.get<CustomerSegments>("/customers/segments", { signal });
  return data;
}

/** Member yang berulang tahun hari ini s.d. 7 hari ke depan, urut dari yang terdekat. */
export async function upcomingBirthdays(today: string, signal?: AbortSignal) {
  const pages = await Promise.all(
    upcomingMonths(today).map((month) =>
      api.get<Page<Customer>>("/customers", {
        params: { birthdayMonth: month, limit: 100 },
        signal,
      }),
    ),
  );
  return pages
    .flatMap(({ data }) => data.data)
    .filter((customer) => isBirthdayUpcoming(customer.birthDate, today));
}

export async function getCustomer(id: Id, signal?: AbortSignal) {
  const { data } = await api.get<CustomerDetail>(`/customers/${id}`, { signal });
  return data;
}

export async function saveCustomer(input: CustomerInput, id?: Id) {
  const { data } = id
    ? await api.patch<SavedCustomer>(`/customers/${id}`, input)
    : await api.post<SavedCustomer>("/customers", input);
  return data;
}

/** No. HP disimpan sebagai angka saja, awalan 62 diubah menjadi 0. */
export function normalizePhone(value: string) {
  const digits = value.replace(/\D/g, "");
  return digits.startsWith("62") ? `0${digits.slice(2)}` : digits;
}

/** Cari pelanggan lain dengan no. HP yang sama (backend belum punya constraint unik). */
export async function findPhoneOwner(phone: string, excludeId?: Id) {
  const normalized = normalizePhone(phone);
  const { data } = await api.get<Page<Customer>>("/customers", {
    params: { q: normalized, limit: 10 },
  });
  return (
    data.data.find(
      (customer) =>
        customer.id !== excludeId && normalizePhone(customer.phoneNumber) === normalized,
    ) ?? null
  );
}

/** Seluruh riwayat (maks. 5 halaman × 100 item) supaya statistik member lengkap. */
export async function customerHistory(id: Id, signal?: AbortSignal) {
  const items: TreatmentHistoryItem[] = [];
  let total = 0;
  for (let page = 1; page <= 5; page++) {
    const { data } = await api.get<TreatmentHistoryPage>(`/customers/${id}/treatments`, {
      params: { page, limit: 100 },
      signal,
    });
    items.push(...data.data);
    total = data.total;
    if (items.length >= total) break;
  }
  return { items, complete: items.length >= total, total };
}

export async function customerVouchers(id: Id, signal?: AbortSignal) {
  const { data } = await api.get<MemberVoucher[]>(`/customers/${id}/vouchers`, { signal });
  return data;
}

export async function birthdayTemplate(signal?: AbortSignal) {
  const { data } = await api.get<VoucherTemplate[]>("/voucher-templates", { signal });
  const matches = data.filter((template) => template.name === BIRTHDAY_TEMPLATE_NAME);
  return matches.find((template) => template.active) ?? matches[0] ?? null;
}

export async function saveBirthdayTemplate(input: VoucherTemplateInput, id?: Id) {
  const { data } = id
    ? await api.patch<VoucherTemplate>(`/voucher-templates/${id}`, input)
    : await api.post<VoucherTemplate>("/voucher-templates", input);
  return data;
}

/** Kategori menu, untuk menamai kategori di riwayat member. */
export async function listCategories(signal?: AbortSignal) {
  const { data } = await api.get<Category[]>("/categories", { signal });
  return data;
}
