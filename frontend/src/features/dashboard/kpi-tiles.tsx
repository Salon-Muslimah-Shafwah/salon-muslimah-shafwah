import { formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ReportSummary } from "@/types/api";
import { formatPercent } from "./aggregate";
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

/** Satu angka di baris metrik: label, nilai (Fraunces), lalu perubahan. */
function Figure({
  label,
  value,
  footer,
  lead = false,
  className,
}: {
  label: string;
  value: string;
  footer: React.ReactNode;
  lead?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-1 pr-4 lg:px-6 lg:first:pl-0 print:px-6 print:first:pl-0",
        className,
      )}
    >
      <span className="text-sm text-muted-foreground">{label}</span>
      <span
        className={cn(
          "truncate font-heading leading-tight font-semibold tabular",
          lead ? "text-3xl md:text-4xl print:text-4xl" : "text-2xl",
        )}
        title={value}
      >
        {value}
      </span>
      <span className="min-w-0">{footer}</span>
    </div>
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
  return (
    <section
      aria-label="Metrik utama"
      className="grid grid-cols-2 gap-y-5 border-y py-5 lg:grid-cols-[1.35fr_1fr_1fr_1fr] lg:divide-x print:grid-cols-[1.35fr_1fr_1fr_1fr] print:divide-x"
    >
      <Figure
        lead
        className="col-span-2 lg:col-span-1 print:col-span-1"
        label="Omzet"
        value={formatRupiah(summary.omzet)}
        footer={<Trend current={summary.omzet} previous={previous.omzet} label={previousLabel} />}
      />
      <Figure
        label="Transaksi"
        value={summary.transaksi.toLocaleString("id-ID")}
        footer={
          <Trend current={summary.transaksi} previous={previous.transaksi} label={previousLabel} />
        }
      />
      <Figure
        label="Rata-rata per transaksi"
        value={formatRupiah(summary.rataRataTiket)}
        footer={
          <Trend
            current={summary.rataRataTiket}
            previous={previous.rataRataTiket}
            label={previousLabel}
          />
        }
      />
      <Figure
        className="col-span-2 lg:col-span-1 print:col-span-1"
        label="Komisi stylist"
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
