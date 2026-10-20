"use client";
import { useState } from "react";
import Link from "next/link";
import { exportSales, listTransactions, refundTransaction } from "./api";
import { useResource } from "@/lib/use-resource";
import { rupiah, statusLabel, tanggal } from "@/lib/format";
import { ResourceState } from "@/components/resource-state";
import { Form } from "@/components/form";
import { Button } from "@/components/ui/button";
import { refundSchema } from "@/lib/validation";

export function TransactionHistory({ owner }: { owner: boolean }) {
  const state = useResource(listTransactions);
  const [refundId, setRefundId] = useState("");
  const [error, setError] = useState("");
  return (
    <section className="subsection">
      <div className="section-title">
        <h2>Transaksi terbaru</h2>
        {owner && (
          <Button
            variant="outline"
            onClick={() => exportSales().catch((error) => setError(error.message))}
          >
            Unduh CSV
          </Button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      <ResourceState loading={state.loading} error={state.error} retry={state.refresh} />
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Invoice</th>
              <th>Pelanggan</th>
              <th>Waktu</th>
              <th>Status</th>
              <th>Total</th>
              <th>Tindakan</th>
            </tr>
          </thead>
          <tbody>
            {state.data?.map((sale) => (
              <tr key={sale.id}>
                <td>
                  <Link href={`/invoice/${sale.id}`}>{sale.invoice}</Link>
                </td>
                <td>{sale.customer?.name ?? "Umum"}</td>
                <td>{tanggal(sale.createdAt)}</td>
                <td>{statusLabel[sale.status]}</td>
                <td>{rupiah(sale.total)}</td>
                <td>
                  {owner && sale.status === "PAID" && (
                    <Button variant="outline" onClick={() => setRefundId(sale.id)}>
                      Refund penuh
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {state.data?.length === 0 && (
        <p>Belum ada transaksi. Simpan pembayaran untuk membuat invoice pertama.</p>
      )}
      {refundId && (
        <section className="subsection">
          <h3>Pengembalian dana penuh</h3>
          <p>
            Pastikan pengembalian pembayaran sudah dilakukan. Stok dan poin akan dibalik oleh
            sistem.
          </p>
          <Form
            key={refundId}
            schema={refundSchema}
            fields={[{ name: "reason", label: "Alasan pengembalian dana" }]}
            label="Konfirmasi refund"
            submit={async (data) => {
              await refundTransaction(refundId, data.reason);
              await state.refresh();
              setRefundId("");
            }}
          />
          <Button variant="outline" onClick={() => setRefundId("")}>
            Batal
          </Button>
        </section>
      )}
    </section>
  );
}
