import { useState } from "react";
import { useSearchParams } from "react-router";
import { ChevronLeft, ChevronRight, CircleAlert, Clock3, HandCoins, Wallet } from "lucide-react";
import { IconBadge } from "@/components/stat-card";
import { FactCard, MetricPanel } from "@/components/metric-panel";
import { Button } from "@/components/ui/button";
import { segmentedGroup, segmentedItem } from "@/components/ui/segmented";
import { Skeleton } from "@/components/ui/skeleton";
import { todayJakarta } from "@/features/member/birthday";
import { useRequest } from "@/hooks/use-request";
import { formatRupiah } from "@/lib/format";
import type { Id, PayrollPreview } from "@/types/api";
import { getPayrollPreview } from "./api";
import { PayrollPanel } from "./payroll-panel";
import { PayrollTable } from "./payroll-table";
import { monthLabel, payrollTotals, readMonth, salaryBreakdown, shiftMonth } from "./salary";
import { SalarySettings, SalarySettingSheet } from "./salary-settings";
import { SalarySlip } from "./salary-slip";

/** Selama demo memakai dataset SCRUM-18, label data sintetis wajib tampil (aturan SCRUM-21). */
const SYNTHETIC_NOTICE = "Komisi dari data contoh (sintetis)";

type Tab = "rekap" | "pengaturan";

function LoadingState() {
  return (
    <div className="space-y-4" aria-label="Memuat penggajian">
      <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <Skeleton className="h-40 rounded-2xl" />
        <Skeleton className="h-40 rounded-2xl" />
      </div>
      <Skeleton className="h-80 rounded-xl" />
    </div>
  );
}

export function GajiPage() {
  const today = todayJakarta();
  const current = today.slice(0, 7);
  const [params, setParams] = useSearchParams();
  const month = readMonth(params.get("bulan"), today);
  const tab: Tab = params.get("tab") === "pengaturan" ? "pengaturan" : "rekap";
  const label = monthLabel(month);

  const preview = useRequest(`gaji-${month}`, (signal) => getPayrollPreview(month, signal));
  const [panelId, setPanelId] = useState<Id | null>(null);
  const [slipId, setSlipId] = useState<Id | null>(null);
  const [settingId, setSettingId] = useState<Id | null>(null);

  function go(next: { bulan?: string; tab?: Tab }) {
    const bulan = next.bulan ?? month;
    const nextTab = next.tab ?? tab;
    setParams(nextTab === "pengaturan" ? { bulan, tab: nextTab } : { bulan });
    if (next.bulan) setPanelId(null);
  }

  const data: PayrollPreview | null =
    preview.state.status === "success" ? preview.state.data : null;
  const rows = data?.rows ?? [];
  const panelRow = rows.find((row) => row.staffId === panelId) ?? null;
  const slipRow = rows.find((row) => row.staffId === slipId) ?? null;
  const settingRow = rows.find((row) => row.staffId === settingId) ?? null;
  const slipBreakdown = slipRow?.payroll ? salaryBreakdown(slipRow) : null;

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-7xl space-y-4 px-4 py-5 pb-28 md:space-y-5 md:px-6 md:pb-8">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
          <div className="min-w-0">
            <p className="text-sm text-muted-foreground">Penggajian stylist</p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight md:text-[1.75rem]">{label}</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Komisi + gaji pokok + uang harian + bonus − kasbon · {SYNTHETIC_NOTICE}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              aria-label="Bulan sebelumnya"
              onClick={() => go({ bulan: shiftMonth(month, -1) })}
            >
              <ChevronLeft />
            </Button>
            <label className="sr-only" htmlFor="gaji-bulan">
              Pilih bulan
            </label>
            <input
              id="gaji-bulan"
              type="month"
              max={current}
              value={month}
              onChange={(event) => event.target.value && go({ bulan: event.target.value })}
              className="h-11 rounded-md border bg-card px-3 text-sm tabular shadow-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:h-10"
            />
            <Button
              variant="outline"
              size="icon"
              aria-label="Bulan berikutnya"
              disabled={month >= current}
              onClick={() => go({ bulan: shiftMonth(month, 1) })}
            >
              <ChevronRight />
            </Button>
          </div>
        </div>

        <div className={segmentedGroup} role="group" aria-label="Tampilan penggajian">
          {(
            [
              ["rekap", "Rekap bulanan"],
              ["pengaturan", "Pengaturan gaji"],
            ] as const
          ).map(([value, text]) => (
            <button
              key={value}
              type="button"
              aria-pressed={tab === value}
              className={segmentedItem(tab === value)}
              onClick={() => go({ tab: value })}
            >
              {text}
            </button>
          ))}
        </div>

        {preview.state.status === "loading" && <LoadingState />}

        {preview.state.status === "error" && (
          <div className="flex flex-col items-center gap-3 rounded-xl border bg-card p-8 text-center shadow-card">
            <CircleAlert className="size-6 text-danger" aria-hidden />
            <p className="text-sm">Data penggajian gagal dimuat. {preview.state.message}</p>
            <Button variant="outline" onClick={preview.retry}>
              Coba lagi
            </Button>
          </div>
        )}

        {data && rows.length === 0 && (
          <div className="rounded-xl border bg-card p-8 text-center shadow-card">
            <p className="font-medium">Belum ada stylist aktif.</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Tambahkan stylist di data staf, lalu atur gajinya di sini.
            </p>
          </div>
        )}

        {data && rows.length > 0 && tab === "rekap" && (
          <Recap data={data} label={label} onOpen={setPanelId} onSlip={setSlipId} />
        )}

        {data && rows.length > 0 && tab === "pengaturan" && (
          <SalarySettings rows={rows} onEdit={setSettingId} />
        )}
      </div>

      {data && panelRow && (
        <PayrollPanel
          key={`${month}-${panelRow.staffId}`}
          row={panelRow}
          month={month}
          monthLabel={label}
          finished={data.finished}
          today={today}
          onOpenChange={(open) => !open && setPanelId(null)}
          onChanged={preview.refresh}
          onSlip={() => {
            setPanelId(null);
            setSlipId(panelRow.staffId);
          }}
          onSettings={() => {
            setPanelId(null);
            setSettingId(panelRow.staffId);
          }}
        />
      )}

      {settingRow && (
        <SalarySettingSheet
          key={settingRow.staffId}
          row={settingRow}
          month={month}
          onOpenChange={(open) => !open && setSettingId(null)}
          onSaved={preview.refresh}
        />
      )}

      {slipRow?.payroll && slipBreakdown && (
        <SalarySlip
          open
          onOpenChange={(open) => !open && setSlipId(null)}
          nama={slipRow.nama}
          monthLabel={label}
          payroll={slipRow.payroll}
          breakdown={slipBreakdown}
          today={today}
        />
      )}
    </div>
  );
}

function Recap({
  data,
  label,
  onOpen,
  onSlip,
}: {
  data: PayrollPreview;
  label: string;
  onOpen: (id: Id) => void;
  onSlip: (id: Id) => void;
}) {
  const totals = payrollTotals(data.rows);
  const counted = data.rows.length - totals.unsetCount;
  const unpaidParts = [
    totals.recordedCount && `${totals.recordedCount} direkap`,
    totals.draftCount && `${totals.draftCount} draf`,
    totals.unsetCount && `${totals.unsetCount} belum diatur`,
  ].filter(Boolean);

  return (
    <>
      <section
        aria-label="Ringkasan gaji bulan ini"
        className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"
      >
        <MetricPanel label="Total gaji" value={formatRupiah(totals.total)}>
          {totals.total > 0 && (
            <span
              className="mb-3 block h-2 overflow-hidden rounded-full bg-primary-deep"
              aria-hidden
            >
              <span
                className="block h-full rounded-full bg-primary-foreground"
                style={{ width: `${Math.min((totals.paid / totals.total) * 100, 100)}%` }}
              />
            </span>
          )}
          {counted
            ? `${totals.paidCount} dari ${counted} stylist sudah dibayar${totals.draftCount ? " · draf memakai hari bertransaksi" : ""}`
            : "Atur gaji stylist dulu di Pengaturan gaji"}
        </MetricPanel>
        <FactCard
          label="Rincian gaji"
          facts={[
            {
              label: "Komisi bagi hasil",
              value: formatRupiah(totals.komisi),
              icon: HandCoins,
              tone: "violet",
              note: totals.total
                ? `${Math.round((totals.komisi / totals.total) * 100)}% dari total gaji`
                : "Dari rekap komisi bulan ini",
            },
            {
              label: "Sudah dibayar",
              value: formatRupiah(totals.paid),
              icon: Wallet,
              tone: "green",
              note: `${totals.paidCount} dari ${data.rows.length} stylist`,
            },
            {
              label: "Belum dibayar",
              value: formatRupiah(totals.unpaid),
              icon: Clock3,
              tone: "amber",
              note: unpaidParts.length ? unpaidParts.join(" · ") : "Semua gaji sudah dibayar",
            },
          ]}
        />
      </section>

      {!data.finished && (
        <div className="flex items-start gap-3 rounded-xl border border-tone-amber/30 bg-tone-amber-soft p-4 md:items-center">
          <IconBadge icon={CircleAlert} tone="amber" className="size-9 bg-card" />
          <p className="text-sm">
            <span className="font-medium">{label} belum selesai.</span> Komisi masih bisa bertambah,
            jadi angka di bawah masih sementara. Buat rekap setelah tutup bulan.
          </p>
        </div>
      )}

      <PayrollTable rows={data.rows} totals={totals} onOpen={onOpen} onSlip={onSlip} />

      <p className="max-w-3xl text-sm text-muted-foreground">
        <span className="font-semibold text-foreground">Rumus gaji.</span> Komisi + gaji pokok +
        uang harian × hari kerja + bonus Jumat + bonus target (bila omzet ≥ target) + reward kuartal
        + bonus lain − kasbon. Hari kerja terisi dari hari bertransaksi; sesuaikan dengan absen
        fingerprint sebelum membuat rekap.
      </p>
    </>
  );
}
