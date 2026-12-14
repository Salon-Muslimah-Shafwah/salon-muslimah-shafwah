import { ChartColumn, Receipt, TrendingDown, TrendingUp } from "lucide-react";
import { LeafShape } from "@/components/brand";
import { StatCard } from "@/components/stat-card";
import { formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Report, ReportSummary } from "@/types/api";
import { commissionRatio, formatPercent, netAfterCommission } from "./aggregate";
import { percentChange } from "./period";

/** Perubahan vs periode lalu: badge berwarna dengan ikon dan angka, tidak hanya warna. */
function Trend({
  current,
  previous,
  label,
  inverse = false,
}: {
  current: number;
  previous: number;
  label: string;
  /** Di atas panel hijau: satu warna, arahnya dibaca dari ikon. Di cetakan panelnya putih, jadi warna biasa. */
  inverse?: boolean;
}) {
  const change = percentChange(current, previous);
  if (change === null) return <span>Belum ada pembanding</span>;
  const flat = Math.abs(change) < 0.05;
  const up = change > 0;
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1" title={`Dibanding ${label}`}>
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold tabular",
          flat
            ? "bg-muted text-muted-foreground"
            : up
              ? "bg-success/10 text-success"
              : "bg-danger/10 text-danger",
          inverse && "not-print:bg-card not-print:text-primary",
        )}
      >
        {!flat && <Icon className="size-3.5" aria-hidden />}
        <span className="sr-only">{flat ? "Tetap" : up ? "Naik" : "Turun"}</span>
        {formatPercent(Math.abs(change))}
      </span>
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
      <div className="relative col-span-2 flex min-h-48 flex-col justify-between gap-6 overflow-hidden rounded-2xl bg-primary p-5 text-primary-foreground md:p-6 lg:col-span-1 lg:row-span-2 print:col-span-1 print:row-span-2 print:min-h-0 print:border print:bg-card print:p-4 print:text-foreground">
        <LeafShape className="-right-10 -bottom-14 size-64 text-primary-deep/55" />
        <p className="relative text-base font-medium">Omzet</p>
        <div className="relative space-y-3">
          <p
            className="font-heading text-[2.5rem] leading-none font-bold tabular sm:text-5xl print:text-3xl"
            title={omzet}
          >
            {omzet}
          </p>
          <div className="text-sm text-on-primary print:text-muted-foreground">
            <Trend
              current={summary.omzet}
              previous={previous.omzet}
              label={previousLabel}
              inverse
            />
            <p className="mt-2 tabular">Periode lalu {formatRupiah(previous.omzet)}</p>
          </div>
        </div>
      </div>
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
      <div className="col-span-2 flex min-w-0 flex-col gap-3 rounded-xl border bg-card p-4 shadow-card md:p-5 print:gap-2 print:p-3.5">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
          <div className="min-w-0">
            <p className="text-sm font-medium text-muted-foreground">Pendapatan setelah komisi</p>
            <p
              className="mt-1 font-heading text-2xl leading-tight font-bold tabular md:text-[1.875rem]"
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
          <div className="flex h-2.5 gap-0.5" aria-hidden>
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
