import { useState } from "react";
import { CircleAlert, RefreshCw, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { RequestState } from "@/hooks/use-request";
import { cn } from "@/lib/utils";
import type { InsightLevel, InsightResult } from "@/types/api";
import { rangeLabel } from "./period";

const LEVELS: Record<InsightLevel, { label: string; className: string }> = {
  peringatan: { label: "Peringatan", className: "bg-warning/15 text-amber-800" },
  peluang: { label: "Peluang", className: "bg-success/12 text-emerald-800" },
  info: { label: "Info", className: "bg-info/12 text-sky-800" },
};

const time = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Jakarta",
});

const track =
  "-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 scrollbar-none md:mx-0 md:grid md:grid-cols-2 md:overflow-visible md:px-0 xl:grid-cols-3 print:mx-0 print:grid print:auto-cols-fr print:grid-flow-col print:overflow-visible print:px-0";
const slot = "w-[85%] shrink-0 snap-start md:w-auto print:w-auto print:break-inside-avoid";

export function InsightPanel({
  state,
  onRetry,
}: {
  state: RequestState<InsightResult>;
  onRetry: () => void;
}) {
  const [active, setActive] = useState(0);
  const data = state.status === "success" ? state.data : null;
  const items = data?.items ?? [];

  return (
    <section
      aria-label="Wawasan Bisnis AI"
      className="flex flex-col gap-4 rounded-xl border bg-card p-4 md:p-5 print:break-inside-avoid"
    >
      <div className="flex items-start gap-2">
        <Sparkles className="mt-0.5 size-5 shrink-0 text-brand-pink" aria-hidden />
        <div className="min-w-0">
          <h3 className="font-semibold">Wawasan Bisnis AI</h3>
          {data && (
            <p className="text-xs text-muted-foreground">
              30 hari s.d. {rangeLabel({ from: data.to, to: data.to })} · diperbarui{" "}
              {time.format(new Date(data.generatedAt))}
            </p>
          )}
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          className="ml-auto print:hidden"
          onClick={onRetry}
          aria-label="Muat ulang wawasan"
          disabled={state.status === "loading"}
        >
          <RefreshCw className={cn(state.status === "loading" && "animate-spin")} />
        </Button>
      </div>

      {state.status === "loading" && (
        <div className={track}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className={cn(slot, "h-36 rounded-lg")} />
          ))}
        </div>
      )}

      {state.status === "error" && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-danger/30 bg-danger/5 p-4 text-sm">
          <CircleAlert className="size-5 text-danger" aria-hidden />
          <span className="mr-auto text-danger">Wawasan belum tersedia. {state.message}</span>
          <Button variant="outline" size="sm" onClick={onRetry}>
            Coba lagi
          </Button>
        </div>
      )}

      {data?.insufficientData && (
        <p className="rounded-lg bg-surface-muted p-4 text-sm text-muted-foreground">
          Data belum cukup untuk wawasan: butuh minimal {data.minDays} hari bertransaksi dalam 30
          hari terakhir, saat ini baru {data.activeDays} hari. Coba pilih periode lain.
        </p>
      )}

      {data && !data.insufficientData && items.length === 0 && (
        <p className="rounded-lg bg-surface-muted p-4 text-sm text-muted-foreground">
          Tidak ada catatan khusus untuk 30 hari ini. Semua indikator dalam batas wajar.
        </p>
      )}

      {items.length > 0 && (
        <>
          <ul
            className={track}
            onScroll={(event) => {
              const list = event.currentTarget;
              const card = list.firstElementChild as HTMLElement | null;
              if (card) setActive(Math.round(list.scrollLeft / (card.offsetWidth + 12)));
            }}
          >
            {items.map((item, index) => {
              const level = LEVELS[item.level];
              return (
                <li
                  key={`${item.id}-${index}`}
                  className={cn(
                    slot,
                    "flex flex-col gap-2 rounded-lg border border-l-4 border-l-brand-pink bg-background p-4",
                  )}
                >
                  <span
                    className={cn(
                      "self-start rounded-full px-2.5 py-0.5 text-xs font-medium",
                      level.className,
                    )}
                  >
                    {level.label}
                  </span>
                  <h4 className="font-semibold">{item.headline}</h4>
                  <p className="text-sm text-muted-foreground">{item.message}</p>
                  <span className="mt-auto pt-1 text-xs text-muted-foreground">{data?.label}</span>
                </li>
              );
            })}
          </ul>
          {items.length > 1 && (
            <div className="flex justify-center gap-1.5 md:hidden print:hidden" aria-hidden>
              {items.map((item, index) => (
                <span
                  key={`${item.id}-${index}`}
                  className={cn(
                    "h-1.5 rounded-full transition-all",
                    index === active ? "w-4 bg-primary" : "w-1.5 bg-border",
                  )}
                />
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
