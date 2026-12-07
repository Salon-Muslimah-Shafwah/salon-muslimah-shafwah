import {
  CircleAlert,
  Info,
  ListChecks,
  RefreshCw,
  TrendingUp,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import { IconBadge, type Tone } from "@/components/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { RequestState } from "@/hooks/use-request";
import { cn } from "@/lib/utils";
import type { InsightLevel, InsightResult } from "@/types/api";
import { insightSteps } from "./insight-action";
import { rangeLabel } from "./period";

/** Level wawasan selalu tampil sebagai ikon + label teks, tidak hanya warna. */
const LEVELS: Record<
  InsightLevel,
  { label: string; icon: LucideIcon; tone: Tone; badge: "warning" | "success" | "info" }
> = {
  peringatan: { label: "Peringatan", icon: TriangleAlert, tone: "amber", badge: "warning" },
  peluang: { label: "Peluang", icon: TrendingUp, tone: "green", badge: "success" },
  info: { label: "Info", icon: Info, tone: "blue", badge: "info" },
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
    <section aria-label="Wawasan 30 hari" className="rounded-xl border bg-card shadow-card">
      <header className="flex items-center gap-3 border-b px-4 py-3.5 md:px-5 print:py-2.5">
        <div className="min-w-0">
          <h3 className="text-base leading-snug font-semibold">Wawasan 30 hari</h3>
          {data && (
            <p className="text-xs text-muted-foreground">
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
            const steps = insightSteps(item);
            return (
              <li
                key={`${item.id}-${index}`}
                className="flex items-start gap-3.5 px-4 py-4 md:px-5 print:py-2 print:break-inside-avoid"
              >
                <IconBadge icon={level.icon} tone={level.tone} className="print:size-8" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <p className="font-semibold">{item.headline}</p>
                    <Badge variant={level.badge}>{level.label}</Badge>
                  </div>
                  <p className="mt-1 max-w-[80ch] text-sm text-muted-foreground print:mt-0.5 print:max-w-none">
                    {item.message}
                  </p>
                  {steps && (
                    <p className="mt-1.5 flex max-w-[80ch] items-start gap-1.5 text-sm print:mt-0.5 print:max-w-none">
                      <ListChecks className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                      <span>
                        <span className="font-medium">Langkah:</span> {steps}
                      </span>
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
