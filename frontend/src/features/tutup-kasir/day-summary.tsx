import { useState } from "react";
import {
  Banknote,
  CircleAlert,
  Landmark,
  QrCode,
  ReceiptText,
  type LucideIcon,
} from "lucide-react";
import { StatCard, IconBadge, type Tone } from "@/components/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { paymentLabel } from "@/features/kasir/payment";
import { receiptNumber, saleDateParts } from "@/features/kasir/receipt";
import { FormSheet } from "@/features/menu/form-parts";
import { useRequest } from "@/hooks/use-request";
import { formatRupiah } from "@/lib/format";
import type { ClosingDay, ClosingMethod } from "@/types/api";
import { loadDaySales } from "./api";
import { METHOD_LABEL, METHODS } from "./closing";

const METHOD_STYLE: Record<ClosingMethod, { icon: LucideIcon; tone: Tone }> = {
  CASH: { icon: Banknote, tone: "green" },
  QRIS: { icon: QrCode, tone: "blue" },
  TRANSFER: { icon: Landmark, tone: "violet" },
};

/** Ringkasan penjualan per metode bayar: kartu angka di tablet/laptop, daftar ringkas di HP. */
export function DaySummary({ date, sales }: { date: string; sales: ClosingDay["sales"] }) {
  const [open, setOpen] = useState(false);
  return (
    <section aria-labelledby="tk-summary" className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="tk-summary" className="text-base font-semibold">
          Ringkasan Penjualan
        </h2>
        <Button
          type="button"
          variant="link"
          className="h-11 px-0 md:h-10"
          onClick={() => setOpen(true)}
          disabled={!sales.transactionCount}
        >
          Lihat {sales.transactionCount} transaksi
        </Button>
      </div>
      <div className="hidden gap-3 sm:grid sm:grid-cols-3">
        {METHODS.map((method) => (
          <StatCard
            key={method}
            label={METHOD_LABEL[method]}
            icon={METHOD_STYLE[method].icon}
            tone={METHOD_STYLE[method].tone}
            value={formatRupiah(sales[method].total)}
            footer={`${sales[method].count} transaksi`}
          />
        ))}
      </div>
      <ul className="divide-y rounded-xl border bg-card shadow-card sm:hidden">
        {METHODS.map((method) => (
          <li key={method} className="flex items-center gap-3 px-4 py-3">
            <IconBadge
              icon={METHOD_STYLE[method].icon}
              tone={METHOD_STYLE[method].tone}
              className="size-9"
            />
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{METHOD_LABEL[method]}</span>
              <span className="block text-xs text-muted-foreground">
                {sales[method].count} transaksi
              </span>
            </span>
            <span className="font-semibold tabular">{formatRupiah(sales[method].total)}</span>
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted-foreground">
        Total{" "}
        <span className="font-semibold text-foreground tabular">
          {sales.transactionCount} transaksi · {formatRupiah(sales.total)}
        </span>{" "}
        (setelah voucher)
      </p>
      <FormSheet
        open={open}
        onOpenChange={setOpen}
        title="Transaksi"
        description="Semua transaksi pada tanggal ini, terbaru di atas."
      >
        <DaySales date={date} />
      </FormSheet>
    </section>
  );
}

function DaySales({ date }: { date: string }) {
  const list = useRequest(`tutup-kasir-transaksi-${date}`, (signal) => loadDaySales(date, signal));
  if (list.state.status === "loading")
    return (
      <div className="space-y-3 p-5" role="status" aria-label="Memuat transaksi">
        {Array.from({ length: 5 }, (_, index) => (
          <Skeleton key={index} className="h-14" />
        ))}
      </div>
    );
  if (list.state.status === "error")
    return (
      <div className="flex flex-col items-center gap-3 p-8 text-center">
        <CircleAlert className="size-8 text-destructive" aria-hidden />
        <p className="text-muted-foreground">{list.state.message}</p>
        <Button onClick={list.retry}>Coba lagi</Button>
      </div>
    );
  const { data, total } = list.state.data;
  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <ul className="divide-y">
        {data.map((sale) => (
          <li key={sale.id} className="flex items-center gap-3 px-5 py-3">
            <ReceiptText className="size-5 shrink-0 text-muted-foreground" aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{sale.customer.name}</span>
              <span className="block text-xs text-muted-foreground tabular">
                {saleDateParts(sale.date).time} · {receiptNumber(sale)}
              </span>
            </span>
            <span className="flex flex-col items-end gap-1">
              <span className="font-semibold tabular">{formatRupiah(sale.actualPrice)}</span>
              <Badge variant={sale.paymentMethod === "CASH" ? "default" : "info"}>
                {paymentLabel(sale.paymentMethod)}
              </Badge>
            </span>
          </li>
        ))}
      </ul>
      {total > data.length && (
        <p className="px-5 py-3 text-xs text-muted-foreground">
          Menampilkan {data.length} dari {total} transaksi.
        </p>
      )}
    </div>
  );
}
