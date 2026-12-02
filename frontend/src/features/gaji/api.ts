import { api } from "@/lib/api";
import type { Id, Payroll, PayrollPreview, PayrollSetting } from "@/types/api";

export async function getPayrollPreview(month: string, signal?: AbortSignal) {
  const { data } = await api.get<PayrollPreview>("/payroll/preview", {
    params: { month },
    signal,
  });
  return data;
}

export type PayrollSettingInput = Omit<PayrollSetting, "id">;

/** POST untuk pengaturan pertama, PATCH (payload lengkap) setelahnya. */
export async function savePayrollSetting(input: PayrollSettingInput, id?: Id) {
  const { data } = id
    ? await api.patch<PayrollSetting>(`/payroll/settings/${id}`, input)
    : await api.post<PayrollSetting>("/payroll/settings", input);
  return data;
}

/** Server menghitung semua komponen; klien hanya mengirim hari kerja dari absen. */
export async function createPayroll(staffId: Id, month: string, workDays: number) {
  const { data } = await api.post<Payroll>("/payroll", { staffId, month, workDays });
  return data;
}

export interface AdjustmentInput {
  title: string;
  amount: number;
  date: string;
  notes: string | null;
}

export async function addPayrollAdjustment(
  payrollId: Id,
  kind: "bonus" | "deduction",
  input: AdjustmentInput,
) {
  await api.post(`/payroll/${payrollId}/${kind === "bonus" ? "bonuses" : "deductions"}`, input);
}

export async function payPayroll(payrollId: Id, paymentMethod: "CASH" | "TRANSFER") {
  const { data } = await api.post<Payroll>(`/payroll/${payrollId}/pay`, { paymentMethod });
  return data;
}
