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
import type { BusinessInsightResult, InsightLevel, InsightResult } from "@/types/api";
import { insightSteps } from "./insight-action";
import { rangeLabel } from "./period";
import { Card } from "@/components/ui/card";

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

export function InsightPanel({
  title = "Wawasan 30 hari",
  state,
  onRetry,
}: {
  title?: string;
  state: RequestState<InsightResult | BusinessInsightResult | null>;
  onRetry: () => void;
}) {
  if (state.status === "success" && !state.data) return null;

  const data = state.status === "success" ? state.data : null;
  const items = data?.items ?? [];
  const current = data && "generatedAt" in data ? data : null;
  const warnings = data && "warnings" in data ? data.warnings : [];

  return (
    <Card role="region" aria-label={title} className="py-0 gap-0 shadow-xs">
      <header className="flex items-center gap-3 px-4 pt-4 pb-1 md:px-5 print:pt-3">
        <div className="min-w-0">
          <h3 className="text-lg leading-snug font-semibold">{title}</h3>
          {data && (
            <p className="text-xs text-muted-foreground">
              {current ? "s.d." : "Data CSV s.d."} {rangeLabel({ from: data.to, to: data.to })}
              {current && ` · diperbarui ${time.format(new Date(current.generatedAt))}`}
              {data.label && ` · ${data.label}`}
            </p>
          )}
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="-mr-2 ml-auto text-muted-foreground print:hidden"
          onClick={onRetry}
          aria-label={`Muat ulang ${title}`}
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

      {current?.insufficientData && (
        <p className="px-4 py-4 text-muted-foreground md:px-5">
          Data belum cukup untuk wawasan: butuh minimal {current.minDays} hari bertransaksi dalam 30
          hari terakhir, saat ini baru {current.activeDays} hari. Coba pilih periode lain.
        </p>
      )}

      {data && !current?.insufficientData && items.length === 0 && (
        <p className="px-4 py-4 text-muted-foreground md:px-5">
          {current
            ? "Tidak ada catatan khusus untuk 30 hari ini. Semua indikator dalam batas wajar."
            : "Belum ada wawasan dari data CSV yang tersedia."}
        </p>
      )}

      {warnings.length > 0 && (
        <ul className="space-y-1 px-4 py-3 text-sm text-muted-foreground md:px-5">
          {warnings.map((warning) => (
            <li key={warning}>{warning}</li>
          ))}
        </ul>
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
    </Card>
  );
}
