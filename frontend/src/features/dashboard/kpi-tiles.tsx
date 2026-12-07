import { ChartColumn, PiggyBank, Receipt, TrendingDown, TrendingUp, Wallet } from "lucide-react";
import { StatCard } from "@/components/stat-card";
import { formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Report, ReportSummary } from "@/types/api";
import { commissionRatio, formatPercent, netAfterCommission } from "./aggregate";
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
        label="Pendapatan setelah komisi"
        value={formatRupiah(net)}
        title={`Omzet ${omzet} dikurangi komisi stylist ${formatRupiah(summary.komisi)}`}
        icon={PiggyBank}
        tone="violet"
        footer={
          <span className="flex flex-col gap-1.5">
            <Trend current={net} previous={netAfterCommission(previous)} label={previousLabel} />
            <span
              className="tabular"
              title="Rasio komisi dihitung dari omzet kotor: harga item sebelum diskon voucher"
            >
              Komisi stylist{" "}
              <span className="font-semibold text-foreground">{formatRupiah(summary.komisi)}</span>
              {ratio !== null && <> ({formatPercent(ratio)} dari omzet kotor)</>}
            </span>
          </span>
        }
      />
    </section>
  );
}
