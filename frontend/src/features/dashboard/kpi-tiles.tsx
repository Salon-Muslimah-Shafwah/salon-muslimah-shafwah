import { ChartColumn, Receipt, TrendingDown, TrendingUp } from "lucide-react";
import { StatCard } from "@/components/stat-card";
import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Report, ReportSummary } from "@/types/api";
import { commissionRatio, formatPercent, netAfterCommission } from "./aggregate";
import { percentChange } from "./period";

/** Perubahan vs periode lalu: badge bergaris (gaya SectionCards shadcn) dengan ikon arah dan angka. */
function Trend({ current, previous, label }: { current: number; previous: number; label: string }) {
  const change = percentChange(current, previous);
  if (change === null) return <span>Belum ada pembanding</span>;
  const flat = Math.abs(change) < 0.05;
  const up = change > 0;
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1" title={`Dibanding ${label}`}>
      <Badge
        variant="outline"
        className={cn("tabular", !flat && (up ? "[&>svg]:text-success" : "[&>svg]:text-danger"))}
      >
        {!flat && <Icon aria-hidden />}
        <span className="sr-only">{flat ? "Tetap" : up ? "Naik" : "Turun"}</span>
        {flat ? "" : up ? "+" : "−"}
        {formatPercent(Math.abs(change))}
      </Badge>
      vs periode lalu
    </span>
  );
}

export function KpiTiles({
  summary,
  previous,
  previousLabel,
  staff,
}: {
  summary: ReportSummary;
  previous: ReportSummary;
  previousLabel: string;
  /** Untuk rasio komisi terhadap omzet kotor (jumlah omzet dikerjakan stylist). */
  staff: Report["staff"];
}) {
  const omzet = formatRupiah(summary.omzet);
  const average = formatRupiah(summary.rataRataTiket);
  const net = netAfterCommission(summary);
  const ratio = commissionRatio(summary.komisi, staff);
  const share = summary.omzet > 0 ? Math.min((summary.komisi / summary.omzet) * 100, 100) : 0;
  return (
    <section
      aria-label="Metrik utama"
      className="grid grid-cols-2 gap-4 lg:grid-cols-[1.35fr_1fr_1fr] print:grid-cols-[1.35fr_1fr_1fr] print:gap-3"
    >
      <Card className="@container/card col-span-2 justify-between gap-6 py-5 shadow-xs lg:col-span-1 lg:row-span-2 print:col-span-1 print:row-span-2 print:py-4">
        <CardHeader className="gap-2 px-5 md:px-6">
          <CardDescription>Omzet</CardDescription>
          <CardTitle
            className="text-4xl leading-none font-semibold tracking-tight tabular @[340px]/card:text-5xl print:text-3xl"
            title={omzet}
          >
            {omzet}
          </CardTitle>
          <div className="pt-1 text-sm text-muted-foreground">
            <Trend current={summary.omzet} previous={previous.omzet} label={previousLabel} />
          </div>
        </CardHeader>
        <CardFooter className="border-t px-5 pt-4 text-sm text-muted-foreground tabular md:px-6 [.border-t]:pt-4">
          Periode lalu {formatRupiah(previous.omzet)}
        </CardFooter>
      </Card>
      <StatCard
        label="Transaksi"
        value={summary.transaksi.toLocaleString("id-ID")}
        icon={Receipt}
        tone="blue"
        footer={
          <Trend current={summary.transaksi} previous={previous.transaksi} label={previousLabel} />
        }
      />
      <StatCard
        label="Rata-rata per transaksi"
        value={average}
        title={average}
        icon={ChartColumn}
        tone="amber"
        footer={
          <Trend
            current={summary.rataRataTiket}
            previous={previous.rataRataTiket}
            label={previousLabel}
          />
        }
      />
      <div className="col-span-2 flex min-w-0 flex-col gap-3 rounded-xl border bg-card p-5 shadow-xs print:gap-2 print:p-3.5">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
          <div className="min-w-0">
            <p className="text-sm text-muted-foreground">Pendapatan setelah komisi</p>
            <p
              className="mt-1 text-2xl leading-tight font-semibold tabular md:text-3xl"
              title={`Omzet ${omzet} dikurangi komisi stylist ${formatRupiah(summary.komisi)}`}
            >
              {formatRupiah(net)}
            </p>
          </div>
          <div className="text-xs text-muted-foreground">
            <Trend current={net} previous={netAfterCommission(previous)} label={previousLabel} />
          </div>
        </div>
        {summary.omzet > 0 && (
          <div className="flex h-2 gap-0.5" aria-hidden>
            <span className="h-full flex-1 rounded-l-full bg-chart-1" />
            <span
              className="h-full rounded-r-full bg-chart-3"
              style={{ width: `${Math.max(share, 1)}%` }}
            />
          </div>
        )}
        <p
          className="text-xs text-muted-foreground tabular"
          title="Rasio komisi dihitung dari omzet kotor: harga item sebelum diskon voucher"
        >
          Komisi stylist{" "}
          <span className="font-semibold text-foreground">{formatRupiah(summary.komisi)}</span>
          {ratio !== null && <> ({formatPercent(ratio)} dari omzet kotor)</>}
        </p>
      </div>
    </section>
  );
}
