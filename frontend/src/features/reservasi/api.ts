import { api } from "@/lib/api";
import type {
  Appointment,
  AppointmentConfirmation,
  AppointmentCalendar,
  AppointmentDay,
  AppointmentInput,
  AppointmentOptions,
  AppointmentReceipt,
  AppointmentSettings,
  Id,
  ScheduleMonth,
} from "@/types/api";
import { isGeneralCustomer, searchCustomers } from "@/features/kasir/api";
import { addDays, normalizePhone, type StaffSource } from "./appointment";
import { mergeMonths, monthsBetween } from "./schedule";

/** Menu, paket, stylist dan slot untuk formulir (endpoint publik, juga dipakai kasir). */
export async function loadOptions(signal?: AbortSignal) {
  const { data } = await api.get<AppointmentOptions>("/public/appointment-options", { signal });
  return data;
}

async function loadSchedule(path: string, from: string, to: string, signal?: AbortSignal) {
  const months = await Promise.all(
    monthsBetween(from, to).map((month) =>
      api.get<ScheduleMonth>(path, { params: { month }, signal }),
    ),
  );
  return mergeMonths(months.map(({ data }) => data));
}

/** Pilihan formulir beserta jadwal kosong sampai `lastDate` (tanpa nama atau jumlah booking). */
export async function loadPublicForm(signal?: AbortSignal) {
  const options = await loadOptions(signal);
  return { options, schedule: await loadPublicSchedule(options, signal) };
}

export function loadPublicSchedule(
  { today, lastDate }: Pick<AppointmentOptions, "today" | "lastDate">,
  signal?: AbortSignal,
) {
  return loadSchedule("/public/appointment-availability", today, lastDate, signal);
}

/** Jadwal kasir 90 hari ke depan, dengan jumlah terisi per jam. */
export function loadStaffSchedule(today: string, signal?: AbortSignal) {
  return loadSchedule("/appointments/availability", today, addDays(today, 90), signal);
}

export async function sendPublicAppointment(
  input: AppointmentInput & { consent: true; source: "FORM" | "CHATBOT" },
) {
  const { data } = await api.post<AppointmentReceipt>("/public/appointments", input);
  return data;
}

export async function loadDay(date: string, signal?: AbortSignal) {
  const { data } = await api.get<AppointmentDay>("/appointments", { params: { date }, signal });
  return data;
}

export async function loadCalendar(month: string, signal?: AbortSignal) {
  const { data } = await api.get<AppointmentCalendar>("/appointments/calendar", {
    params: { month },
    signal,
  });
  return data;
}

export async function rescheduleAppointment(
  id: Id,
  input: { date: string; time: string; staffId: Id | null; notify: boolean },
) {
  const { data } = await api.patch<Appointment>(`/appointments/${id}`, input);
  return data;
}

export async function loadSettings(signal?: AbortSignal) {
  const { data } = await api.get<AppointmentSettings>("/appointments/settings", { signal });
  return data;
}

export async function saveCapacity(slotCapacity: number) {
  const { data } = await api.patch<AppointmentSettings>("/appointments/settings", { slotCapacity });
  return data;
}

export async function closeSchedule(input: {
  date: string;
  time: string | null;
  reason: string | null;
}) {
  const { data } = await api.post<AppointmentSettings>("/appointments/closures", input);
  return data;
}

export async function reopenSchedule(id: Id) {
  // Server mewajibkan badan JSON pada semua perubahan, termasuk DELETE.
  const { data } = await api.delete<AppointmentSettings>(`/appointments/closures/${id}`, {
    data: {},
  });
  return data;
}

export async function getAppointment(id: Id, signal?: AbortSignal) {
  const { data } = await api.get<Appointment>(`/appointments/${id}`, { signal });
  return data;
}

export async function createAppointment(input: AppointmentInput & { source: StaffSource }) {
  const { data } = await api.post<Appointment>("/appointments", input);
  return data;
}

/** Pelanggan dikabari otomatis bila WhatsApp otomatis aktif. */
export async function confirmAppointment(id: Id) {
  const { data } = await api.patch<Appointment>(`/appointments/${id}/status`, {
    status: "CONFIRMED",
  });
  return data;
}

/** Pelanggan memastikan lewat chat atau telepon, bukan lewat tautan. */
export async function markCustomerConfirmed(id: Id) {
  const { data } = await api.post<Appointment>(`/appointments/${id}/customer-confirmation`, {});
  return data;
}

export async function loadConfirmation(token: string, signal?: AbortSignal) {
  const { data } = await api.get<AppointmentConfirmation>(
    `/public/appointment-confirmations/${encodeURIComponent(token)}`,
    { signal },
  );
  return data;
}

export async function sendConfirmation(token: string) {
  const { data } = await api.post<AppointmentConfirmation>(
    `/public/appointment-confirmations/${encodeURIComponent(token)}`,
    {},
  );
  return data;
}

export async function cancelAppointment(id: Id, reason: string, notify: boolean) {
  const { data } = await api.patch<Appointment>(`/appointments/${id}/status`, {
    status: "CANCELLED",
    reason,
    notify,
  });
  return data;
}

/**
 * Member yang nomornya sama persis dengan `phone` (normalisasi sama dengan `matchCustomer` di
 * backend). Backend menautkan otomatis hanya bila hasilnya tepat satu.
 */
export async function membersWithPhone(phone: string, signal?: AbortSignal) {
  const target = normalizePhone(phone);
  const results = await searchCustomers(phone, signal);
  return results.filter(
    (customer) => !isGeneralCustomer(customer) && normalizePhone(customer.phoneNumber) === target,
  );
}
