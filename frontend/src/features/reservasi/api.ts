import { api } from "@/lib/api";
import type {
  Appointment,
  AppointmentCalendar,
  AppointmentDay,
  AppointmentInput,
  AppointmentOptions,
  AppointmentReceipt,
  ChatReply,
  Id,
} from "@/types/api";
import { isGeneralCustomer, searchCustomers } from "@/features/kasir/api";
import { normalizePhone, type StaffSource } from "./appointment";

/** Menu, paket, stylist dan slot untuk formulir (endpoint publik, juga dipakai kasir). */
/** Status chatbot publik; widget disembunyikan bila belum diatur di server. */
export async function chatStatus(signal?: AbortSignal) {
  const { data } = await api.get<{ enabled: boolean }>("/public/chat", { signal });
  return data;
}

export async function askChat(message: string) {
  const { data } = await api.post<ChatReply>("/public/chat", { message });
  return data;
}

export async function loadOptions(signal?: AbortSignal) {
  const { data } = await api.get<AppointmentOptions>("/public/appointment-options", { signal });
  return data;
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

export async function getAppointment(id: Id, signal?: AbortSignal) {
  const { data } = await api.get<Appointment>(`/appointments/${id}`, { signal });
  return data;
}

export async function createAppointment(input: AppointmentInput & { source: StaffSource }) {
  const { data } = await api.post<Appointment>("/appointments", input);
  return data;
}

export async function confirmAppointment(id: Id) {
  const { data } = await api.patch<Appointment>(`/appointments/${id}/status`, {
    status: "CONFIRMED",
  });
  return data;
}

export async function cancelAppointment(id: Id, reason: string) {
  const { data } = await api.patch<Appointment>(`/appointments/${id}/status`, {
    status: "CANCELLED",
    reason,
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
