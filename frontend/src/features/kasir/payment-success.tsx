import { useMemo } from "react";
import { Check, ChevronDown, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatRupiah } from "@/lib/format";
import type { Sale } from "@/types/api";
import { isGeneralCustomer } from "./api";
import { saleCommissions } from "./commission";
import { paymentLabel } from "./payment";
import { buildReceiptLines, receiptNumber, saleDateParts } from "./receipt";
import { PrintReceipt, printReceipt, ReceiptPaper } from "./receipt-preview";

export function PaymentSuccess({
  sale,
  received,
  cashier,
  onFinish,
}: {
  sale: Sale;
  received: number | null;
  cashier: string;
  onFinish: () => void;
}) {
  const lines = useMemo(
    () => buildReceiptLines(sale, { received, cashier }),
    [sale, received, cashier],
  );
  const commissions = useMemo(() => saleCommissions(sale), [sale]);
  const { time } = saleDateParts(sale.date);
  const change = received === null ? null : Math.max(0, received - sale.actualPrice);
  const member = !isGeneralCustomer(sale.customer);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 md:px-6">
        <div className="grid gap-6 md:grid-cols-[1fr_auto]">
          <div className="space-y-5">
            <div>
              <h2 className="flex items-center gap-2 font-heading text-2xl font-semibold">
                <Check className="size-6 shrink-0 text-success" strokeWidth={2.5} aria-hidden />
                Transaksi berhasil disimpan
              </h2>
              <p className="mt-1 text-sm text-muted-foreground tabular">
                {receiptNumber(sale)} · {time} · {paymentLabel(sale.paymentMethod)}
              </p>
            </div>

            <dl className="grid grid-cols-2 gap-x-6 gap-y-4 border-y py-4 sm:flex sm:flex-wrap sm:divide-x">
              <div className="sm:pr-6">
                <dt className="text-xs text-muted-foreground">Total dibayar</dt>
                <dd className="font-heading text-2xl font-bold tracking-tight tabular">
                  {formatRupiah(sale.actualPrice)}
                </dd>
              </div>
              {sale.voucherDiscountAmount > 0 && (
                <div className="sm:px-6">
                  <dt className="text-xs text-brand-pink">
                    {sale.usedVouchers[0]?.snapshotName ?? "Voucher"}
                  </dt>
                  <dd className="font-heading text-2xl font-bold tracking-tight text-brand-pink tabular">
                    − {formatRupiah(sale.voucherDiscountAmount)}
                  </dd>
                </div>
              )}
              {change !== null && (
                <div className="sm:px-6">
                  <dt className="text-xs text-muted-foreground">Kembalian</dt>
                  <dd className="font-heading text-2xl font-bold tracking-tight tabular">
                    {formatRupiah(change)}
                  </dd>
                </div>
              )}
            </dl>

            <section
              aria-labelledby="commission-title"
              className="rounded-xl border bg-card shadow-card"
            >
              <header className="border-b px-4 py-3">
                <h3 id="commission-title" className="text-sm font-semibold">
                  Komisi stylist
                </h3>
                <p className="text-xs text-muted-foreground">
                  Tarif dikunci saat transaksi; dihitung dari harga normal sebelum diskon (aturan
                  R-01–R-05).
                </p>
              </header>
              <ul className="divide-y">
                {commissions.map((line) => (
                  <li key={line.itemId} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                    <span className="w-20 shrink-0 font-medium">{line.staffName}</span>
                    <span className="min-w-0 flex-1 truncate text-muted-foreground">
                      {line.title}
                    </span>
                    {line.needsReview ? (
                      <span className="rounded-md bg-tone-amber-soft px-1.5 py-0.5 text-xs font-medium text-warning">
                        Perlu review
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground tabular">
                        {line.percent.toLocaleString("id-ID", { maximumFractionDigits: 2 })}%
                      </span>
                    )}
                    <span className="w-20 text-right font-semibold tabular">
                      {formatRupiah(line.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            {member && (
              <p className="text-sm text-muted-foreground">
                Riwayat kunjungan {sale.customer.name} diperbarui (kunjungan ke-
                {sale.customer.totalVisitCount}).
              </p>
            )}
          </div>

          <div className="space-y-3">
            <details className="group md:hidden">
              <summary className="flex h-11 cursor-pointer list-none items-center justify-between rounded-md border bg-card px-4 text-sm font-medium">
                Lihat Struk
                <ChevronDown
                  className="size-4 transition-transform group-open:rotate-180"
                  aria-hidden
                />
              </summary>
              <ReceiptPaper lines={lines} className="mt-3" />
            </details>
            <ReceiptPaper lines={lines} className="hidden md:block" />
            <Button variant="outline" className="w-full" onClick={printReceipt}>
              <Printer />
              Cetak Struk
            </Button>
          </div>
        </div>
      </div>

      <div className="shrink-0 border-t bg-card px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] md:px-6">
        <Button size="pos" className="w-full" onClick={onFinish} autoFocus>
          Transaksi Baru
        </Button>
      </div>

      <PrintReceipt lines={lines} />
    </div>
  );
}
