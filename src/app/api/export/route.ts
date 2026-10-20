import { NextResponse } from "next/server";
import { requireActor } from "@/server/auth";
import { csvCell } from "@/lib/rules";
import { exportTransactions } from "@/server/services/reports";
import { response } from "@/server/http";
export async function GET() {
  let csv = "";
  const result = await response(async () => {
    const sales = await exportTransactions(await requireActor());
    csv =
      "\uFEFF" +
      [
        [
          "Invoice",
          "Waktu UTC",
          "Status",
          "Subtotal",
          "Diskon",
          "Pajak",
          "Total",
          "Waktu refund UTC",
        ],
        ...sales.map((s) => [
          s.invoice,
          s.createdAt.toISOString(),
          s.status,
          s.subtotal,
          s.discount,
          s.tax,
          s.total,
          s.refundedAt?.toISOString() ?? "",
        ]),
      ]
        .map((row) => row.map(csvCell).join(","))
        .join("\r\n");
    return {};
  });
  if (!result.ok) return result;
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": "attachment; filename=transaksi-shafwah.csv",
      "Cache-Control": "no-store",
    },
  });
}
