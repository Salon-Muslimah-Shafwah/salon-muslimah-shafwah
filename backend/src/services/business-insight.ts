import { z } from "zod";
import { demoData } from "../lib/environment.js";
import { DomainError } from "../lib/rules.js";

const tokenSchema = z.object({ access_token: z.string().min(1) });
const reportSchema = z.object({
  data_sampai: z.iso.date(),
  label: z.string(),
  insight: z.array(
    z.object({
      id: z.string(),
      nama: z.string(),
      tingkat: z.enum(["peringatan", "peluang", "info"]),
      topik: z.string(),
      narasi: z.string(),
      tindakan: z.string(),
    }),
  ),
  peringatan_sistem: z.array(z.string()),
});

const unavailable = () => new DomainError("Business Insight sedang tidak tersedia.", 502);

/** Permintaan ber-token ke layanan Business Insight; null bila layanannya tidak dipasang. */
export async function insightService(path: string, body?: unknown) {
  const url = process.env.BUSINESS_INSIGHT_URL?.trim().replace(/\/+$/, "");
  if (!url) return null;
  const password = process.env.BUSINESS_INSIGHT_PASSWORD;
  if (!password) throw unavailable();

  const options = {
    redirect: "error",
    signal: AbortSignal.timeout(25_000),
  } as const;
  const json = { "content-type": "application/json" };
  try {
    const authentication = await fetch(`${url}/token`, {
      ...options,
      method: "POST",
      headers: json,
      body: JSON.stringify({ password }),
    });
    if (!authentication.ok) throw unavailable();
    const { access_token } = tokenSchema.parse(await authentication.json());
    const headers = { authorization: `Bearer ${access_token}`, accept: "application/json" };
    return await fetch(`${url}${path}`, {
      ...options,
      ...(body === undefined
        ? { headers }
        : { method: "POST", headers: { ...headers, ...json }, body: JSON.stringify(body) }),
    });
  } catch {
    throw unavailable();
  }
}

export async function businessInsight() {
  // Laporan ini dihitung dari CSV data contoh, jadi tidak berlaku untuk database salon sungguhan.
  if (!demoData()) return null;
  const response = await insightService("/insights");
  if (!response) return null;

  if (response.status === 404) {
    throw new DomainError("Data CSV Business Insight belum lengkap.", 503);
  }
  if (!response.ok) throw unavailable();

  const report = reportSchema.safeParse(await response.json().catch(() => null));
  if (!report.success) throw unavailable();
  return {
    to: report.data.data_sampai,
    label: report.data.label,
    warnings: report.data.peringatan_sistem,
    items: report.data.insight.map((item) => ({
      id: item.id,
      level: item.tingkat,
      topic: item.topik,
      headline: item.nama,
      message: item.narasi,
      action: item.tindakan,
    })),
  };
}
