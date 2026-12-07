import { useState } from "react";
import { useSearchParams } from "react-router";
import {
  CircleAlert,
  FileDown,
  HandCoins,
  History,
  Info,
  LoaderCircle,
  Scissors,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { IconBadge, StatCard } from "@/components/stat-card";
import { Button } from "@/components/ui/button";
import { segmentedGroup, segmentedItem } from "@/components/ui/segmented";
import { Skeleton } from "@/components/ui/skeleton";
import { PeriodPicker } from "@/features/dashboard/period-picker";
import {
  monthRange,
  periodParams,
  rangeLabel,
  readPeriod,
  type Preset,
  type Range,
} from "@/features/dashboard/period";
import { getPayrollPreview } from "@/features/gaji/api";
import { payStatusBadges, wholeMonth, type PayStatusBadge } from "@/features/gaji/salary";
import { todayJakarta } from "@/features/member/birthday";
import { useRequest } from "@/hooks/use-request";
import { errorMessage } from "@/lib/errors";
import { formatRupiah } from "@/lib/format";
import type { CommissionReport, Id } from "@/types/api";
import { downloadCommissionCsv, getCommissions } from "./api";
import { CommissionSlip } from "./commission-slip";
import { commissionTotals, firstReviewStylist, shareOf, stylistCategories } from "./commission";
import { StylistBreakdown } from "./stylist-breakdown";
import { StylistItems } from "./stylist-items";
import { StylistSummary } from "./stylist-summary";

/** Selama demo memakai dataset SCRUM-18, label data sintetis wajib tampil (aturan SCRUM-21). */
const SYNTHETIC_NOTICE = "Data contoh (sintetis) untuk prototipe";

function LoadingState() {
  return (
    <div className="space-y-4" aria-label="Memuat rekap komisi">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-32 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-14 rounded-xl" />
      <Skeleton className="h-80 rounded-xl" />
    </div>
  );
}

export function KomisiPage() {
  const today = todayJakarta();
  const [params, setParams] = useSearchParams();
  const { preset, range } = readPeriod(params, today);
  const key = `${range.from}_${range.to}`;
  const stylistId = params.get("stylist");
  const reviewOnly = params.get("review") === "1";
  const [slipFor, setSlipFor] = useState<Id | null>(null);
  const [downloading, setDownloading] = useState(false);

  const recap = useRequest(`komisi-${key}`, (signal) => getCommissions(range, null, signal));
  // Status gaji hanya untuk periode satu bulan; gagal (mis. bukan Owner) cukup diabaikan.
  const payMonth = wholeMonth(range, today);
  const payroll = useRequest(`komisi-gaji-${payMonth ?? "-"}`, (signal) =>
    payMonth ? getPayrollPreview(payMonth, signal).catch(() => null) : Promise.resolve(null),
  );
  const payStatus =
    payroll.state.status === "success" && payroll.state.data
      ? payStatusBadges(payroll.state.data.rows)
      : undefined;
  const detail = useRequest(`komisi-${key}-${stylistId ?? "-"}`, (signal) =>
    stylistId ? getCommissions(range, stylistId, signal) : Promise.resolve(null),
  );

  function update(next: Record<string, string>, stylist: Id | null, review = reviewOnly) {
    setParams({ ...next, ...(stylist ? { stylist } : {}), ...(review ? { review: "1" } : {}) });
  }
  const currentPeriod = () =>
    Object.fromEntries([...params].filter(([name]) => name !== "stylist" && name !== "review"));
  const choose = (next: Preset, custom?: Range) => update(periodParams(next, custom), stylistId);
  const select = (id: Id | null) => update(currentPeriod(), id);
  const setReviewOnly = (review: boolean) => update(currentPeriod(), stylistId, review);

  /** "Tampilkan item" di kartu Perlu review: buka stylist yang punya item ditahan. */
  function showReview(stylists: CommissionReport["stylists"]) {
    update(currentPeriod(), firstReviewStylist(stylists, stylistId), true);
    requestAnimationFrame(() =>
      document
        .getElementById("komisi-detail")
        ?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
  }

  async function download() {
    setDownloading(true);
    try {
      await downloadCommissionCsv(range);
    } catch (error) {
      toast.error(`CSV gagal diunduh. ${errorMessage(error)}`);
    } finally {
      setDownloading(false);
    }
  }

  const data: CommissionReport | null = recap.state.status === "success" ? recap.state.data : null;
  const empty = data !== null && data.stylists.length === 0;

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-7xl space-y-4 px-4 py-5 pb-28 md:space-y-5 md:px-6 md:pb-8">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
          <div className="min-w-0">
            <p className="text-sm text-muted-foreground">Rekap komisi stylist</p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight tabular md:text-[1.75rem]">
              {rangeLabel(range)}
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Dihitung otomatis per item dari transaksi kasir · {SYNTHETIC_NOTICE}
            </p>
          </div>
          <div className="flex w-full min-w-0 flex-wrap items-center gap-3 md:w-auto">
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
            <Button
              variant="outline"
              disabled={downloading || !data || empty}
              onClick={() => void download()}
            >
              {downloading ? (
                <LoaderCircle data-icon="inline-start" className="animate-spin" />
              ) : (
                <FileDown data-icon="inline-start" />
              )}
              Unduh CSV
            </Button>
          </div>
        </div>

        {recap.state.status === "loading" && <LoadingState />}

        {recap.state.status === "error" && (
          <div className="flex flex-col items-center gap-3 rounded-xl border bg-card p-8 text-center shadow-card">
            <CircleAlert className="size-6 text-danger" aria-hidden />
            <p className="text-sm">Rekap komisi gagal dimuat. {recap.state.message}</p>
            <Button variant="outline" onClick={recap.retry}>
              Coba lagi
            </Button>
          </div>
        )}

        {data && empty && (
          <div className="flex flex-col items-center gap-3 rounded-xl border bg-card p-8 text-center shadow-card">
            <p className="font-medium">Belum ada pekerjaan stylist pada {rangeLabel(range)}.</p>
            {data.lastTransactionDate ? (
              <Button
                onClick={() => choose("custom", monthRange(data.lastTransactionDate!, today))}
              >
                <History data-icon="inline-start" />
                Lihat data terakhir ({rangeLabel(monthRange(data.lastTransactionDate, today))})
              </Button>
            ) : (
              <p className="text-sm text-muted-foreground">
                Komisi muncul setelah ada transaksi di halaman Kasir.
              </p>
            )}
          </div>
        )}

        {data && !empty && (
          <Recap
            data={data}
            range={range}
            today={today}
            stylistId={stylistId}
            detail={detail}
            onSelect={select}
            slipFor={slipFor}
            onSlip={setSlipFor}
            payStatus={payStatus}
            reviewOnly={reviewOnly}
            onReviewOnly={setReviewOnly}
            onShowReview={() => showReview(data.stylists)}
          />
        )}
      </div>
    </div>
  );
}

function Recap({
  data,
  range,
  today,
  stylistId,
  detail,
  onSelect,
  slipFor,
  onSlip,
  payStatus,
  reviewOnly,
  onReviewOnly,
  onShowReview,
}: {
  data: CommissionReport;
  range: Range;
  today: string;
  stylistId: Id | null;
  detail: ReturnType<typeof useRequest<CommissionReport | null>>;
  onSelect: (id: Id | null) => void;
  slipFor: Id | null;
  onSlip: (id: Id | null) => void;
  payStatus?: Map<Id, PayStatusBadge>;
  reviewOnly: boolean;
  onReviewOnly: (review: boolean) => void;
  onShowReview: () => void;
}) {
  const totals = commissionTotals(data.stylists);
  const selected = data.stylists.find((stylist) => stylist.id === stylistId) ?? null;
  const slipStylist = data.stylists.find((stylist) => stylist.id === slipFor) ?? null;

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total komisi"
          value={formatRupiah(totals.komisi)}
          icon={HandCoins}
          tone="violet"
          footer={`${shareOf(totals.komisi, totals.omzet)} dari omzet dikerjakan`}
        />
        <StatCard
          label="Omzet dikerjakan"
          value={formatRupiah(totals.omzet)}
          icon={Wallet}
          tone="green"
          footer="Harga item sebelum diskon voucher"
        />
        <StatCard
          label="Item dikerjakan"
          value={totals.item.toLocaleString("id-ID")}
          icon={Scissors}
          tone="blue"
          footer={`Oleh ${data.stylists.length} stylist`}
        />
        <StatCard
          label="Perlu review"
          value={`${totals.perluReview} item`}
          icon={CircleAlert}
          tone="amber"
          footer={
            totals.perluReview ? (
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                Menu tanpa tarif, ditahan Rp 0
                <button
                  type="button"
                  className="font-semibold text-primary underline-offset-4 hover:underline"
                  onClick={onShowReview}
                >
                  Tampilkan item
                </button>
              </span>
            ) : (
              "Semua menu sudah punya tarif"
            )
          }
        />
      </div>

      <div className="flex items-start gap-3 rounded-xl border bg-card p-4 shadow-card md:items-center">
        <IconBadge icon={Info} tone="blue" className="size-9" />
        <p className="text-sm text-muted-foreground">
          <span className="font-medium text-foreground">Aturan komisi:</span> tarif mengikuti tiap
          menu · paket {data.paketPersen}% (sementara) · diskon voucher tidak mengurangi komisi ·
          menu tanpa tarif ditahan Rp 0 untuk direview.
        </p>
      </div>

      <div className={segmentedGroup} role="group" aria-label="Pilih stylist">
        {[{ id: null, nama: "Semua" }, ...data.stylists].map((stylist) => (
          <button
            key={stylist.id ?? "semua"}
            type="button"
            aria-pressed={stylist.id === (selected?.id ?? null)}
            className={segmentedItem(stylist.id === (selected?.id ?? null), "min-w-11")}
            onClick={() => onSelect(stylist.id)}
          >
            {stylist.nama}
          </button>
        ))}
      </div>

      <StylistSummary
        stylists={data.stylists}
        totals={totals}
        selectedId={selected?.id ?? null}
        onSelect={(id) => onSelect(id === selected?.id ? null : id)}
        onSlip={onSlip}
        payStatus={payStatus}
      />

      {selected && (
        <div className="grid gap-4 lg:grid-cols-5">
          <StylistBreakdown
            className="lg:col-span-2 lg:self-start"
            stylist={selected}
            rows={stylistCategories(data.categories, selected.id)}
            onSlip={() => onSlip(selected.id)}
          />
          <StylistItems
            key={`${range.from}_${range.to}_${selected.id}_${reviewOnly}`}
            id="komisi-detail"
            className="lg:col-span-3 scroll-mt-4"
            state={detail.state}
            onRetry={detail.retry}
            reviewOnly={reviewOnly}
            onReviewOnly={onReviewOnly}
          />
        </div>
      )}

      {slipStylist && (
        <CommissionSlip
          open
          onOpenChange={(open) => !open && onSlip(null)}
          stylist={slipStylist}
          rows={stylistCategories(data.categories, slipStylist.id)}
          periodLabel={rangeLabel(range)}
          today={today}
        />
      )}
    </>
  );
}
