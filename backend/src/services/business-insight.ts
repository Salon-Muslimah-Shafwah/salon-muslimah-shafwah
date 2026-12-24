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

export async function businessInsight() {
  // Laporan ini dihitung dari CSV data contoh, jadi tidak berlaku untuk database salon sungguhan.
  if (!demoData()) return null;
  const url = process.env.BUSINESS_INSIGHT_URL?.trim().replace(/\/+$/, "");
  if (!url) return null;
  const password = process.env.BUSINESS_INSIGHT_PASSWORD;
  const unavailable = () => new DomainError("Business Insight sedang tidak tersedia.", 502);
  if (!password) throw unavailable();

  const options = {
    redirect: "error",
    signal: AbortSignal.timeout(25_000),
  } as const;
  let response: Response;
  try {
    const authentication = await fetch(`${url}/token`, {
      ...options,
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password }),
    });
    if (!authentication.ok) throw unavailable();
    const { access_token } = tokenSchema.parse(await authentication.json());
    response = await fetch(`${url}/insights`, {
      ...options,
      headers: { authorization: `Bearer ${access_token}`, accept: "application/json" },
    });
  } catch {
    throw unavailable();
  }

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
