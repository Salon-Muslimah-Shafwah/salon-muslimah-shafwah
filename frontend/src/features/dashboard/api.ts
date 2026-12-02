import { api } from "@/lib/api";
import type { InsightResult, Report } from "@/types/api";
import type { Range } from "./period";

export async function getReport(range: Range, signal?: AbortSignal) {
  const { data } = await api.get<Report>("/reports", { params: range, signal });
  return data;
}

export async function getInsights(range: Range, signal?: AbortSignal) {
  const { data } = await api.get<InsightResult>("/reports/insights", { params: range, signal });
  return data;
}
