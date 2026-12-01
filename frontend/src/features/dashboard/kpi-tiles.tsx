import { Line, LineChart } from "recharts";
import { formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ReportSummary } from "@/types/api";
import { formatPercent, type TrendPoint } from "./aggregate";
import { percentChange } from "./period";

function Trend({ current, previous, label }: { current: number; previous: number; label: string }) {
  const change = percentChange(current, previous);
  if (change === null)
    return <span className="text-xs text-muted-foreground">Belum ada pembanding</span>;
  const flat = Math.abs(change) < 0.05;
  const up = change > 0;
  return (
    <span
      className={cn(
        "text-xs font-medium tabular",
        flat ? "text-muted-foreground" : up ? "text-success" : "text-danger",
      )}
      title={`Dibanding ${label}`}
    >
      {flat ? "■" : up ? "▲" : "▼"} {formatPercent(Math.abs(change))}
      <span className="hidden font-normal text-muted-foreground sm:inline print:inline">
        {" "}
        vs periode lalu
      </span>
    </span>
  );
}

function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const data = values.map((value, index) => ({ index, value }));
  return (
    <div className="hidden h-8 w-20 shrink-0 sm:block print:block" aria-hidden>
      {/* Ukuran tetap (bukan ResponsiveContainer) karena di HP elemen ini disembunyikan. */}
      <LineChart
        width={80}
        height={32}
        data={data}
        margin={{ top: 2, right: 2, bottom: 2, left: 2 }}
      >
        <Line
          type="monotone"
          dataKey="value"
          stroke="var(--chart-1)"
          strokeWidth={1.5}
          dot={false}
          isAnimationActive={false}
        />
      </LineChart>
    </div>
  );
}

function Tile({
  label,
  value,
  footer,
  spark,
}: {
  label: string;
  value: string;
  footer: React.ReactNode;
  spark?: number[];
}) {
  return (
    <article className="flex min-w-0 flex-col gap-1.5 rounded-xl border bg-card p-4">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span
        className="truncate text-base font-semibold tabular sm:text-xl md:text-2xl print:text-2xl"
        title={value}
      >
        {value}
      </span>
      <div className="flex min-h-8 items-end justify-between gap-2">
        <span className="min-w-0">{footer}</span>
        {spark && <Sparkline values={spark} />}
      </div>
    </article>
  );
}

export function KpiTiles({
  summary,
  previous,
  previousLabel,
  points,
}: {
  summary: ReportSummary;
  previous: ReportSummary;
  previousLabel: string;
  points: TrendPoint[];
}) {
  const commissionShare = summary.omzet ? (summary.komisi / summary.omzet) * 100 : 0;
  return (
    <section
      aria-label="Metrik utama"
      className="grid grid-cols-2 gap-3 xl:grid-cols-4 print:grid-cols-4"
    >
      <Tile
        label="Omzet"
        value={formatRupiah(summary.omzet)}
        footer={<Trend current={summary.omzet} previous={previous.omzet} label={previousLabel} />}
        spark={points.map((p) => p.omzet)}
      />
      <Tile
        label="Transaksi"
        value={summary.transaksi.toLocaleString("id-ID")}
        footer={
          <Trend current={summary.transaksi} previous={previous.transaksi} label={previousLabel} />
        }
        spark={points.map((p) => p.transaksi)}
      />
      <Tile
        label="Rata-rata / Transaksi"
        value={formatRupiah(summary.rataRataTiket)}
        footer={
          <Trend
            current={summary.rataRataTiket}
            previous={previous.rataRataTiket}
            label={previousLabel}
          />
        }
        spark={points.filter((p) => p.transaksi).map((p) => p.omzet / p.transaksi)}
      />
      <Tile
        label="Komisi Stylist"
        value={formatRupiah(summary.komisi)}
        footer={
          <span className="text-xs text-muted-foreground tabular">
            {formatPercent(commissionShare)} dari omzet
          </span>
        }
      />
    </section>
  );
}
