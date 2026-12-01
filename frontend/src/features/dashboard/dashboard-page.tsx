import { useSearchParams } from "react-router";
import { CircleAlert, FileDown, History, Inbox } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAdmin } from "@/features/auth/session";
import { todayJakarta } from "@/features/member/birthday";
import { useRequest } from "@/hooks/use-request";
import { categoryRows, formatPercent, topMenus, trendSeries } from "./aggregate";
import { formatRupiah } from "@/lib/format";
import { getInsights, getReport } from "./api";
import { BarList, DashboardCard, EmptyNote } from "./dashboard-card";
import { InsightPanel } from "./insight-panel";
import { KpiTiles } from "./kpi-tiles";
import { PaymentDonut } from "./payment-donut";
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

/** Selama demo memakai dataset SCRUM-18, label data sintetis wajib tampil (aturan SCRUM-21). */
const SYNTHETIC_NOTICE = "Data contoh (sintetis) untuk prototipe";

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
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-28 rounded-xl" />
        ))}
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
  const today = todayJakarta();
  const [params, setParams] = useSearchParams();
  const { preset, range } = readPeriod(params, today);
  const key = `${range.from}_${range.to}`;

  const report = useRequest(`report-${key}`, (signal) => getReport(range, signal));
  const insights = useRequest(`insights-${range.to}`, (signal) => getInsights(range, signal));

  const choose = (next: Preset, custom?: Range) => setParams(periodParams(next, custom));

  return (
    <div className="h-full overflow-y-auto print:h-auto print:overflow-visible">
      <style>{"@media print { @page { size: A4 landscape; margin: 10mm; } }"}</style>
      <div className="dashboard-print-root mx-auto max-w-7xl space-y-4 px-4 py-5 pb-28 md:space-y-5 md:px-6 md:pb-8 print:p-0">
        <div className="flex flex-wrap items-end gap-3">
          <div className="mr-auto min-w-0">
            <h2 className="text-xl font-semibold md:text-2xl">
              Assalamu'alaikum, {admin.name} <span aria-hidden>👋</span>
            </h2>
            <p className="text-sm text-muted-foreground">
              Ringkasan bisnis Salon Shafwah · <span className="tabular">{rangeLabel(range)}</span>
            </p>
            <span className="mt-1.5 inline-flex rounded-full bg-surface-muted px-2.5 py-0.5 text-xs text-muted-foreground">
              {SYNTHETIC_NOTICE}
            </span>
          </div>
          <Button variant="outline" className="print:hidden" onClick={() => void printReport()}>
            <FileDown data-icon="inline-start" />
            Unduh Laporan (PDF)
          </Button>
        </div>

        <div className="print:hidden">
          <PeriodPicker
            key={key}
            preset={preset}
            range={range}
            today={today}
            onPreset={(next) => choose(next)}
            onCustom={(next) => choose("custom", next)}
          />
        </div>

        {report.state.status === "loading" && <LoadingState />}

        {report.state.status === "error" && (
          <div className="flex flex-col items-center gap-3 rounded-xl border bg-card p-8 text-center">
            <CircleAlert className="size-8 text-danger" aria-hidden />
            <p className="text-sm">Laporan gagal dimuat. {report.state.message}</p>
            <Button variant="outline" onClick={report.retry}>
              Coba lagi
            </Button>
          </div>
        )}

        {report.state.status === "success" &&
          (() => {
            const data = report.state.data;
            const trend = trendSeries(data);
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
                  points={trend.points}
                />
                <p className="-mt-1 text-xs text-muted-foreground md:-mt-2">
                  Perubahan dibanding periode sebelumnya dengan panjang sama ({previousLabel}).
                </p>

                <InsightPanel state={insights.state} onRetry={insights.retry} />

                {empty ? (
                  <div className="flex flex-col items-center gap-3 rounded-xl border bg-card p-8 text-center">
                    <Inbox className="size-8 text-muted-foreground" aria-hidden />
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
                  </div>
                ) : (
                  <>
                    <div className="grid gap-4 lg:grid-cols-3 print:grid-cols-3">
                      <RevenueTrendChart
                        className="lg:col-span-2 print:col-span-2"
                        points={trend.points}
                        granularity={trend.granularity}
                        currentLabel={rangeLabel(range)}
                      />
                      <PaymentDonut payments={data.payments} />
                    </div>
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
