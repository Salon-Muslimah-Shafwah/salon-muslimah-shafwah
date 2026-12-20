import { api } from "@/lib/api";
import type { BusinessInsightResult, Forecast, InsightResult, Report } from "@/types/api";
import type { Range } from "./period";

export async function getReport(range: Range, signal?: AbortSignal) {
  const { data } = await api.get<Report>("/reports", { params: range, signal });
  return data;
}

export async function getInsights(range: Range, signal?: AbortSignal) {
  const { data } = await api.get<InsightResult>("/reports/insights", { params: range, signal });
  return data;
}

export async function getForecast(signal?: AbortSignal) {
  const { data } = await api.get<Forecast | null>("/reports/forecast", { signal, timeout: 30_000 });
  return data;
}

export async function getBusinessInsight(signal?: AbortSignal) {
  const { data } = await api.get<BusinessInsightResult | null>("/reports/business-insight", {
    signal,
    timeout: 30_000,
  });
  return data;
}
