import { useSearchParams } from "react-router";
import { CircleAlert, FileDown, History } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAdmin, useDataNotice } from "@/features/auth/session";
import { todayJakarta } from "@/features/member/birthday";
import { useRequest } from "@/hooks/use-request";
import {
  categoryRows,
  formatPercent,
  granularityParam,
  readGranularity,
  recapGranularity,
  topMenus,
  trendSeries,
  type Granularity,
} from "./aggregate";
import { formatRupiah } from "@/lib/format";
import { getBusinessInsight, getForecast, getInsights, getReport } from "./api";
import { BarList, DashboardCard, EmptyNote } from "./dashboard-card";
import { ForecastCard } from "./forecast-card";
import { InsightPanel } from "./insight-panel";
import { KpiTiles } from "./kpi-tiles";
import { PaymentMix } from "./payment-mix";
import { PeriodRecap } from "./period-recap";
import { PeriodPicker } from "./period-picker";
import {
  monthRange,
  periodParams,
  rangeLabel,
  readPeriod,
  type Preset,
  type Range,
} from "./period";
import { RevenueTrendChart } from "./revenue-trend-chart";
import { StylistLeaderboard } from "./stylist-leaderboard";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
} from "@/components/ui/empty";

/**
 * Cetak/simpan PDF A4 lanskap. Lebar halaman dikunci dulu (kelas `printing-dashboard`)
 * lalu ditunggu sebentar agar grafik Recharts mengukur ulang sebelum dialog cetak terbuka.
 */
async function printReport() {
  const root = document.documentElement;
  root.classList.add("printing-dashboard");
  const done = () => {
    root.classList.remove("printing-dashboard");
    window.removeEventListener("afterprint", done);
  };
  window.addEventListener("afterprint", done);
  await document.fonts.ready;
  await new Promise((resolve) => window.setTimeout(resolve, 250));
  window.print();
}

function LoadingState() {
  return (
    <div className="space-y-4" aria-label="Memuat dashboard">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-[1.35fr_1fr_1fr]">
        <Skeleton className="col-span-2 h-48 rounded-xl lg:col-span-1 lg:row-span-2 lg:h-auto" />
        <Skeleton className="h-36 rounded-xl" />
        <Skeleton className="h-36 rounded-xl" />
        <Skeleton className="col-span-2 h-36 rounded-xl" />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-80 rounded-xl lg:col-span-2" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    </div>
  );
}

export function DashboardPage() {
  const admin = useAdmin();
  const notice = useDataNotice("Ringkasan bisnis Salon Shafwah");
  const today = todayJakarta();
  const [params, setParams] = useSearchParams();
  const { preset, range } = readPeriod(params, today);
  const key = `${range.from}_${range.to}`;
  const requested = readGranularity(params);

  const report = useRequest(`report-${key}`, (signal) => getReport(range, signal));
  const insights = useRequest(`insights-${range.to}`, (signal) => getInsights(range, signal));
  const forecast = useRequest("forecast", getForecast);
  const businessInsight = useRequest("business-insight", getBusinessInsight);

  // Pilihan tren ikut terbawa saat periode berganti; dipakai lagi bila tersedia untuk rentang baru.
  const choose = (next: Preset, custom?: Range) =>
    setParams({
      ...periodParams(next, custom),
      ...(requested ? { tren: granularityParam(requested) } : {}),
    });
  const chooseGranularity = (next: Granularity) =>
    setParams(
      (current) => {
        const updated = new URLSearchParams(current);
        updated.set("tren", granularityParam(next));
        return updated;
      },
      { replace: true },
    );

  return (
    <div className="h-full overflow-y-auto print:h-auto print:overflow-visible">
      <style>{"@media print { @page { size: A4 landscape; margin: 10mm; } }"}</style>
      <div className="dashboard-print-root mx-auto max-w-7xl space-y-4 px-4 pt-2 pb-28 md:space-y-5 md:px-6 md:pb-8 print:space-y-3 print:p-0">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
          <div className="min-w-0">
            <p className="text-sm text-muted-foreground">Assalamu'alaikum, {admin.name}</p>
            <h2 className="mt-0.5 text-2xl font-semibold tabular">{rangeLabel(range)}</h2>
            <p className="mt-1 text-xs text-muted-foreground">{notice}</p>
          </div>
          <div className="flex w-full min-w-0 flex-wrap items-center gap-3 md:w-auto print:hidden">
            <div className="w-full min-w-0 md:w-auto">
              <PeriodPicker
                key={key}
                preset={preset}
                range={range}
                today={today}
                onPreset={(next) => choose(next)}
                onCustom={(next) => choose("custom", next)}
              />
            </div>
            <Button variant="outline" onClick={() => void printReport()}>
              <FileDown data-icon="inline-start" />
              Unduh PDF
            </Button>
          </div>
        </div>

        {report.state.status === "loading" && <LoadingState />}

        {report.state.status === "error" && (
          <Empty className="border border-solid bg-card shadow-xs">
            <EmptyHeader>
              <EmptyMedia variant="icon" className="text-destructive">
                <CircleAlert />
              </EmptyMedia>
              <EmptyDescription>Laporan gagal dimuat. {report.state.message}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button variant="outline" onClick={report.retry}>
                Coba lagi
              </Button>
            </EmptyContent>
          </Empty>
        )}

        {report.state.status === "success" &&
          (() => {
            const data = report.state.data;
            const trend = trendSeries(data, requested);
            const recap = trendSeries(data, recapGranularity(trend.granularity));
            // Rekap baru berarti kalau ada minimal dua periode untuk dibandingkan.
            const showRecap =
              recap.granularity === recapGranularity(trend.granularity) && recap.points.length >= 2;
            const previousLabel = rangeLabel({ from: data.previousFrom, to: data.previousTo });
            const empty = data.summary.transaksi === 0;
            // Periode kosong tapi DB punya transaksi: tawarkan bulan transaksi terakhir.
            const latest = data.lastTransactionDate
              ? monthRange(data.lastTransactionDate, today)
              : null;
            const menus = topMenus(data.treatments);
            const categories = categoryRows(data.categories);
            return (
              <>
                <KpiTiles
                  summary={data.summary}
                  previous={data.previousSummary}
                  previousLabel={previousLabel}
                  staff={data.staff}
                />
                <p className="-mt-1 text-xs text-muted-foreground md:-mt-2">
                  Perubahan dibanding periode sebelumnya dengan panjang sama ({previousLabel}).
                </p>

                {empty ? (
                  <Empty className="gap-3 border border-solid bg-card p-8 shadow-xs md:p-8">
                    <p className="font-medium">Belum ada transaksi pada {rangeLabel(range)}.</p>
                    {latest ? (
                      <Button onClick={() => choose("custom", latest)}>
                        <History data-icon="inline-start" />
                        Lihat data terakhir ({rangeLabel(latest)})
                      </Button>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        Transaksi dari halaman Kasir akan muncul di sini.
                      </p>
                    )}
                  </Empty>
                ) : (
                  <div className="grid gap-4 lg:grid-cols-3 print:grid-cols-3">
                    <RevenueTrendChart
                      className="lg:col-span-2 print:col-span-2"
                      points={trend.points}
                      granularity={trend.granularity}
                      options={trend.options}
                      onGranularity={chooseGranularity}
                      currentLabel={rangeLabel(range)}
                    />
                    <PaymentMix payments={data.payments} />
                  </div>
                )}

                <ForecastCard state={forecast.state} onRetry={forecast.retry} />
                <InsightPanel state={insights.state} onRetry={insights.retry} />
                <InsightPanel
                  title="Business Insight"
                  state={businessInsight.state}
                  onRetry={businessInsight.retry}
                />

                {!empty && (
                  <>
                    {showRecap && (
                      <PeriodRecap points={recap.points} granularity={recap.granularity} />
                    )}
                    <div className="grid gap-4 lg:grid-cols-2 print:grid-cols-2">
                      <DashboardCard
                        title="Menu Terlaris"
                        description="Jumlah dikerjakan, menu satuan"
                      >
                        {menus.length ? (
                          <BarList
                            rows={menus.map((m) => ({
                              key: m.id,
                              label: m.title,
                              value: m.count,
                              display: `${m.count}×`,
                              note: formatRupiah(m.omzet),
                            }))}
                          />
                        ) : (
                          <EmptyNote>Belum ada menu terjual.</EmptyNote>
                        )}
                      </DashboardCard>
                      <DashboardCard
                        title="Omzet per Kategori"
                        description="Harga item sebelum diskon voucher"
                      >
                        {categories.length ? (
                          <BarList
                            rows={categories.map((c) => ({
                              key: c.kategori,
                              label: c.label,
                              title: `${c.kategori} · ${c.item} item`,
                              value: c.omzet,
                              display: formatRupiah(c.omzet),
                              note: formatPercent(c.percent),
                            }))}
                          />
                        ) : (
                          <EmptyNote>Belum ada omzet per kategori.</EmptyNote>
                        )}
                      </DashboardCard>
                    </div>
                    <StylistLeaderboard staff={data.staff} />
                  </>
                )}
              </>
            );
          })()}
      </div>
    </div>
  );
}
