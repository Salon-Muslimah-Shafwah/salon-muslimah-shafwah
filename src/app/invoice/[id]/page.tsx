import { notFound, redirect } from "next/navigation";
import { actor } from "@/server/auth";
import { db } from "@/server/db";
import { getSale } from "@/server/services/sales";
import { DomainError } from "@/lib/rules";
import { rupiah, statusLabel, tanggal } from "@/lib/format";
import { PrintButton } from "@/components/print-button";
export const dynamic = "force-dynamic";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const user = await actor();
  if (!user) redirect("/masuk");
  const { id } = await params;
  const sale = await getSale(user, id).catch((error) => {
    if (error instanceof DomainError && [403, 404].includes(error.status)) notFound();
    throw error;
  });
  const settings = await db.businessSettings.findUniqueOrThrow({ where: { id: 1 } });
  const payment = sale.payments.find((p) => p.kind === "PAYMENT");
  if (!payment) throw new Error("Transaksi tidak memiliki catatan pembayaran.");
  return (
    <article className="invoice section">
      <div className="section-title">
        <div>
          <p className="overline">{settings.name}</p>
          <h1>Invoice</h1>
        </div>
        <PrintButton />
      </div>
      <p className="invoice-number">{sale.invoice}</p>
      <p>
        {tanggal(sale.createdAt)} · {sale.customer?.name ?? "Pelanggan umum"}
      </p>
      <p>
        Status: {statusLabel[sale.status]} ·{" "}
        {payment.method === "CASH"
          ? "Tunai"
          : payment.method === "BANK_TRANSFER"
            ? "Transfer bank (manual)"
            : "QRIS (verifikasi manual)"}
      </p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Item</th>
              <th>Jumlah</th>
              <th>Harga satuan</th>
              <th>Diskon</th>
              <th>Pajak</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {sale.items.map((i) => (
              <tr key={i.id}>
                <td>{i.name}</td>
                <td>{i.quantity}</td>
                <td>{rupiah(i.unitPrice)}</td>
                <td>{rupiah(i.discount)}</td>
                <td>{rupiah(i.tax)}</td>
                <td>{rupiah(i.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="invoice-totals">
        {[
          ["Subtotal", sale.subtotal],
          ["Diskon dan penukaran poin", sale.discount],
          ["Pajak", sale.tax],
          ["Total tagihan", sale.total],
          ["Dibayar", payment.tendered],
          ["Kembalian", payment.tendered - sale.total],
        ].map(([label, amount]) => (
          <div className="summary-row" key={label}>
            <span>{label}</span>
            <strong>{rupiah(Number(amount))}</strong>
          </div>
        ))}
      </div>
      <p>
        Member saat transaksi: {sale.membershipName ?? "Umum"}. Poin digunakan:{" "}
        {sale.redeemedPoints}. Poin diperoleh: {sale.earnedPoints}.
      </p>
      {sale.refundedAt && (
        <p>
          Pengembalian penuh: {rupiah(sale.total)} pada {tanggal(sale.refundedAt)}. Alasan:{" "}
          {sale.refundReason}
        </p>
      )}
      <p className="muted">Terima kasih telah merawat diri bersama Shafwah.</p>
    </article>
  );
}
