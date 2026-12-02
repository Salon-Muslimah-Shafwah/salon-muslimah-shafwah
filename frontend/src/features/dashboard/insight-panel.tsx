import {
  CircleAlert,
  Info,
  RefreshCw,
  TrendingUp,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { RequestState } from "@/hooks/use-request";
import { cn } from "@/lib/utils";
import type { InsightLevel, InsightResult } from "@/types/api";
import { rangeLabel } from "./period";

/** Level wawasan selalu tampil sebagai ikon + teks, tidak hanya warna. */
const LEVELS: Record<InsightLevel, { label: string; icon: LucideIcon; className: string }> = {
  peringatan: { label: "Peringatan", icon: TriangleAlert, className: "text-warning" },
  peluang: { label: "Peluang", icon: TrendingUp, className: "text-success" },
  info: { label: "Info", icon: Info, className: "text-info" },
};

const time = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Jakarta",
});

/**
 * Wawasan dari aturan SCRUM-21 (nanti dari API model tim AI). Daftar baris berpemisah
 * garis tipis; di HP baris ditumpuk, tanpa carousel.
 */
export function InsightPanel({
  state,
  onRetry,
}: {
  state: RequestState<InsightResult>;
  onRetry: () => void;
}) {
  const data = state.status === "success" ? state.data : null;
  const items = data?.items ?? [];

  return (
    <section aria-label="Wawasan 30 hari" className="rounded-lg border bg-card">
      <header className="flex items-start gap-3 border-b px-4 py-3 md:px-5">
        <div className="min-w-0">
          <h3 className="font-heading text-lg leading-snug font-medium">Wawasan 30 hari</h3>
          {data && (
            <p className="text-sm text-muted-foreground">
              s.d. {rangeLabel({ from: data.to, to: data.to })} · diperbarui{" "}
              {time.format(new Date(data.generatedAt))} · {data.label}
            </p>
          )}
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="-mr-2 ml-auto text-muted-foreground print:hidden"
          onClick={onRetry}
          aria-label="Muat ulang wawasan"
          disabled={state.status === "loading"}
        >
          <RefreshCw className={cn(state.status === "loading" && "animate-spin")} />
        </Button>
      </header>

      {state.status === "loading" && (
        <div className="space-y-3 px-4 py-4 md:px-5" role="status" aria-label="Memuat wawasan">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-12" />
          ))}
        </div>
      )}

      {state.status === "error" && (
        <div className="flex flex-wrap items-center gap-3 px-4 py-4 text-sm md:px-5">
          <CircleAlert className="size-5 text-danger" aria-hidden />
          <span className="mr-auto text-danger">Wawasan belum tersedia. {state.message}</span>
          <Button variant="outline" onClick={onRetry}>
            Coba lagi
          </Button>
        </div>
      )}

      {data?.insufficientData && (
        <p className="px-4 py-4 text-muted-foreground md:px-5">
          Data belum cukup untuk wawasan: butuh minimal {data.minDays} hari bertransaksi dalam 30
          hari terakhir, saat ini baru {data.activeDays} hari. Coba pilih periode lain.
        </p>
      )}

      {data && !data.insufficientData && items.length === 0 && (
        <p className="px-4 py-4 text-muted-foreground md:px-5">
          Tidak ada catatan khusus untuk 30 hari ini. Semua indikator dalam batas wajar.
        </p>
      )}

      {items.length > 0 && (
        <ol className="divide-y">
          {items.map((item, index) => {
            const level = LEVELS[item.level];
            const Icon = level.icon;
            return (
              <li
                key={`${item.id}-${index}`}
                className="grid gap-1 px-4 py-3.5 md:grid-cols-[8.5rem_minmax(0,1fr)] md:gap-4 md:px-5 print:grid-cols-[8.5rem_minmax(0,1fr)] print:gap-4 print:py-2.5 print:break-inside-avoid"
              >
                <span
                  className={cn(
                    "flex items-center gap-1.5 self-start text-sm font-medium md:pt-px print:pt-px",
                    level.className,
                  )}
                >
                  <Icon className="size-4 shrink-0" aria-hidden />
                  {level.label}
                </span>
                <div className="min-w-0">
                  <p className="font-semibold">{item.headline}</p>
                  <p className="mt-0.5 max-w-[72ch] text-foreground/80">{item.message}</p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
