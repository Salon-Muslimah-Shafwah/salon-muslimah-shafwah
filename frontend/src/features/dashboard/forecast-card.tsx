import { CircleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { RequestState } from "@/hooks/use-request";
import type { Forecast } from "@/types/api";
import { BarList, DashboardCard, EmptyNote } from "./dashboard-card";
import { forecastView } from "./forecast";

/** Prakiraan jumlah layanan tujuh hari ke depan. Tidak tampil bila layanannya belum dipasang. */
export function ForecastCard({
  state,
  onRetry,
}: {
  state: RequestState<Forecast | null>;
  onRetry: () => void;
}) {
  const title = "Prakiraan 7 hari";
  if (state.status === "success" && !state.data) return null;
  if (state.status === "loading")
    return (
      <DashboardCard title={title}>
        <Skeleton className="h-40" aria-label="Memuat prakiraan" />
      </DashboardCard>
    );
  if (state.status === "error")
    return (
      <DashboardCard title={title}>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <CircleAlert className="size-5 text-danger" aria-hidden />
          <span className="mr-auto text-danger">{state.message}</span>
          <Button variant="outline" onClick={onRetry}>
            Coba lagi
          </Button>
        </div>
      </DashboardCard>
    );
  const data = state.data!;
  if (!data.ready)
    return (
      <DashboardCard title={title}>
        <EmptyNote>
          Data belum cukup. Prakiraan butuh {data.minDays} hari transaksi, saat ini baru {data.days}{" "}
          hari.
        </EmptyNote>
      </DashboardCard>
    );

  const view = forecastView(data);
  const max = Math.max(...view.days.map((day) => day.items), 1);
  return (
    <DashboardCard
      title={title}
      description={`Perkiraan jumlah layanan ${view.period}, beserta rentangnya`}
    >
      <p className="text-sm">
        Sekitar <span className="font-semibold tabular">{view.total} layanan</span>, paling ramai{" "}
        <span className="font-semibold">{view.busiest.label}</span>.
      </p>
      <div className="grid gap-6 lg:grid-cols-2 print:grid-cols-2">
        <ol className="grid grid-cols-7 gap-1.5 sm:gap-2" aria-label="Perkiraan per hari">
          {view.days.map((day) => (
            <li key={day.date} className="flex min-w-0 flex-col items-center gap-1 text-center">
              <div className="flex h-28 w-full flex-col items-center justify-end gap-1 print:h-20">
                <span className="text-sm font-medium tabular">{day.value}</span>
                <div
                  className="w-full max-w-10 rounded-t-md bg-chart-1"
                  style={{ height: `${Math.max((day.items / max) * 75, 2)}%` }}
                  aria-hidden
                />
              </div>
              <span className="text-xs">{day.label}</span>
              <span className="text-xs text-muted-foreground tabular">{day.range}</span>
            </li>
          ))}
        </ol>
        <BarList rows={view.categories} />
      </div>
      <p className="text-xs text-muted-foreground">{view.method}</p>
    </DashboardCard>
  );
}
