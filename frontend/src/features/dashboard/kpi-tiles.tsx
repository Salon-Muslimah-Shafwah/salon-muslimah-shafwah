import { ChartColumn, HandCoins, Receipt, TrendingDown, TrendingUp, Wallet } from "lucide-react";
import { StatCard } from "@/components/stat-card";
import { formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ReportSummary } from "@/types/api";
import { formatPercent } from "./aggregate";
import { percentChange } from "./period";

/** Perubahan vs periode lalu: badge berwarna dengan ikon dan angka, tidak hanya warna. */
function Trend({ current, previous, label }: { current: number; previous: number; label: string }) {
  const change = percentChange(current, previous);
  if (change === null) return <span>Belum ada pembanding</span>;
  const flat = Math.abs(change) < 0.05;
  const up = change > 0;
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1" title={`Dibanding ${label}`}>
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-semibold tabular",
          flat
            ? "bg-muted text-muted-foreground"
            : up
              ? "bg-success/10 text-success"
              : "bg-danger/10 text-danger",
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
}: {
  summary: ReportSummary;
  previous: ReportSummary;
  previousLabel: string;
}) {
  const commissionShare = summary.omzet ? (summary.komisi / summary.omzet) * 100 : 0;
  const omzet = formatRupiah(summary.omzet);
  const average = formatRupiah(summary.rataRataTiket);
  const commission = formatRupiah(summary.komisi);
  return (
    <section
      aria-label="Metrik utama"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4 print:grid-cols-4"
    >
      <StatCard
        label="Omzet"
        value={omzet}
        title={omzet}
        icon={Wallet}
        tone="green"
        footer={<Trend current={summary.omzet} previous={previous.omzet} label={previousLabel} />}
      />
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
      <StatCard
        label="Komisi stylist"
        value={commission}
        title={commission}
        icon={HandCoins}
        tone="violet"
        footer={
          <span className="tabular">
            <span className="font-semibold text-foreground">{formatPercent(commissionShare)}</span>{" "}
            dari omzet
          </span>
        }
      />
    </section>
  );
}
