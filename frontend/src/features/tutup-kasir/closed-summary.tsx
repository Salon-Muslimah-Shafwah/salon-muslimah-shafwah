import type { ReactNode } from "react";
import { Link } from "react-router";
import { ArrowLeft, CircleCheck, Pencil, Printer, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PrintReceipt, printReceipt, ReceiptPaper } from "@/features/kasir/receipt-preview";
import { formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ClosingDay, CashClosing } from "@/types/api";
import {
  closingReportLines,
  closingTime,
  signedRupiah,
  STATUS_BADGE,
  STATUS_LABEL,
} from "./closing";
import { DaySummary } from "./day-summary";
import { Card } from "@/components/ui/card";

/** Hari yang sudah ditutup: ringkasan tersimpan, peringatan transaksi susulan, cetak dan koreksi. */
export function ClosedSummary({
  data,
  closing,
  onCorrect,
}: {
  data: ClosingDay;
  closing: CashClosing;
  onCorrect: () => void;
}) {
  const late = data.lateSales && data.lateSales.count > 0 ? data.lateSales : null;
  const corrected = closing.updatedAt.slice(0, 16) !== closing.createdAt.slice(0, 16);
  const isToday = data.date === data.today;
  const lines = closingReportLines(closing);
  return (
    <div className="space-y-4 md:space-y-5">
      {late && (
        <Card
          role="alert"
          className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center shadow-none"
        >
          <TriangleAlert className="size-5 shrink-0 text-warning" aria-hidden />
          <p className="min-w-0 flex-1 text-sm">
            <span className="font-semibold">Ada {late.count} transaksi setelah kasir ditutup</span>
            {late.cash > 0 && <> (tunai {formatRupiah(late.cash)})</>}.{" "}
            {data.canCorrect
              ? "Koreksi agar laporan sesuai isi laci."
              : "Koreksi hanya bisa di hari yang sama; catat di laporan hari berikutnya."}
          </p>
          {data.canCorrect && (
            <Button variant="outline" className="bg-card" onClick={onCorrect}>
              <Pencil />
              Koreksi
            </Button>
          )}
        </Card>
      )}
      <DaySummary date={data.date} sales={data.sales} />

      <div className="grid gap-4 md:gap-5 xl:grid-cols-[minmax(0,11fr)_minmax(0,9fr)] xl:items-start">
        <Card
          role="region"
          aria-labelledby="tk-closed-title"
          className="py-0 gap-0 min-w-0 shadow-xs"
        >
          <div className="flex items-start gap-3 border-b p-4 md:p-5">
            <CircleCheck className="size-8 shrink-0 text-success" aria-hidden />
            <div className="min-w-0">
              <h2 id="tk-closed-title" className="text-lg font-semibold">
                {isToday ? "Kasir hari ini sudah ditutup" : "Kasir tanggal ini sudah ditutup"}
              </h2>
              <p className="text-sm text-muted-foreground">
                Pukul {closingTime(closing.createdAt)}
                {corrected && <> · dikoreksi {closingTime(closing.updatedAt)}</>}
                {closing.cashierName && <> · {closing.cashierName}</>}
              </p>
            </div>
          </div>
          <dl className="space-y-2.5 p-4 text-sm md:p-5">
            <Row label="Modal awal">
              {formatRupiah(closing.openingCash)}
              <Badge variant="secondary" className="ml-2">
                {closing.openingCashSource === "AUTO" ? "Otomatis" : "Manual"}
              </Badge>
            </Row>
            <Row label="Penjualan tunai">+ {formatRupiah(closing.cashSales)}</Row>
            {closing.cashOut > 0 && (
              <Row label="Kas keluar" hint={closing.cashOutNote}>
                − {formatRupiah(closing.cashOut)}
              </Row>
            )}
            <Row label="Kas seharusnya" strong>
              {formatRupiah(closing.expectedCash)}
            </Row>
            <Row label="Uang di laci" strong>
              {formatRupiah(closing.actualCash)}
            </Row>
            <div
              className={cn(
                "flex items-center justify-between gap-3 rounded-lg px-3 py-2.5",
                closing.status === "MATCH"
                  ? "bg-success/10 text-success"
                  : closing.status === "SURPLUS"
                    ? "bg-info/10 text-info"
                    : "bg-danger/10 text-danger",
              )}
            >
              <dt className="font-medium">Selisih</dt>
              <dd className="flex items-center gap-2 text-lg font-semibold tabular">
                {signedRupiah(closing.difference)}
                <Badge variant={STATUS_BADGE[closing.status]}>{STATUS_LABEL[closing.status]}</Badge>
              </dd>
            </div>
            {closing.notes && <Row label="Catatan" hint={closing.notes} />}
            {closing.sales.QRIS.count > 0 && (
              <Row label="QRIS dicocokkan">{closing.qrisChecked ? "Ya" : "Belum"}</Row>
            )}
            {closing.sales.TRANSFER.count > 0 && (
              <Row label="Transfer dicocokkan">{closing.transferChecked ? "Ya" : "Belum"}</Row>
            )}
          </dl>
          <div className="flex flex-wrap gap-2 border-t p-4 md:p-5">
            <Button className="basis-full" onClick={printReceipt}>
              <Printer />
              Cetak Laporan Harian
            </Button>
            {data.canCorrect && !late && (
              <Button variant="outline" className="flex-auto" onClick={onCorrect}>
                <Pencil />
                Koreksi
              </Button>
            )}
            <Button variant="outline" className="flex-auto" asChild>
              <Link to="/kasir">
                <ArrowLeft />
                Kembali ke Kasir
              </Link>
            </Button>
          </div>
        </Card>
        <section
          aria-labelledby="tk-report-title"
          className="hidden min-w-0 rounded-xl border bg-muted/40 p-5 xl:block"
        >
          <h2 id="tk-report-title" className="mb-3 text-sm font-medium text-muted-foreground">
            Pratinjau laporan harian (struk 58mm)
          </h2>
          <ReceiptPaper lines={lines} />
        </section>
      </div>
      <PrintReceipt lines={lines} />
    </div>
  );
}

function Row({
  label,
  hint,
  strong,
  children,
}: {
  label: string;
  hint?: string | null;
  strong?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="min-w-0 text-muted-foreground">
        {label}
        {hint && <span className="block text-foreground">{hint}</span>}
      </dt>
      {children && (
        <dd className={cn("shrink-0 text-right tabular", strong && "font-semibold")}>{children}</dd>
      )}
    </div>
  );
}
