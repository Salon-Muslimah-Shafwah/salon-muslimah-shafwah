import { useState } from "react";
import { useSearchParams } from "react-router";
import { ChevronLeft, ChevronRight, CircleAlert, Clock3, HandCoins, Wallet } from "lucide-react";
import { IconBadge } from "@/components/stat-card";
import { FactCard, MetricPanel } from "@/components/metric-panel";
import { Button } from "@/components/ui/button";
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
import { MonthPicker } from "@/components/month-picker";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
} from "@/components/ui/empty";
import { Card } from "@/components/ui/card";

/** Selama demo memakai dataset SCRUM-18, label data sintetis wajib tampil (aturan SCRUM-21). */
const SYNTHETIC_NOTICE = "Komisi dari data contoh (sintetis)";

type Tab = "rekap" | "pengaturan";

function LoadingState() {
  return (
    <div className="space-y-4" aria-label="Memuat penggajian">
      <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <Skeleton className="h-40 rounded-xl" />
        <Skeleton className="h-40 rounded-xl" />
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
            <h2 className="mt-1 text-2xl font-semibold tracking-tight md:text-[1.75rem]">
              {label}
            </h2>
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
            <MonthPicker
              id="gaji-bulan"
              aria-label="Pilih bulan"
              max={current}
              value={month}
              onChange={(next) => go({ bulan: next })}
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

        <Tabs value={tab} onValueChange={(value) => go({ tab: value as Tab })}>
          <TabsList aria-label="Tampilan penggajian">
            <TabsTrigger value="rekap">Rekap bulanan</TabsTrigger>
            <TabsTrigger value="pengaturan">Pengaturan gaji</TabsTrigger>
          </TabsList>
        </Tabs>

        {preview.state.status === "loading" && <LoadingState />}

        {preview.state.status === "error" && (
          <Empty className="border border-solid bg-card shadow-xs">
            <EmptyHeader>
              <EmptyMedia variant="icon" className="text-destructive">
                <CircleAlert />
              </EmptyMedia>
              <EmptyDescription>
                Data penggajian gagal dimuat. {preview.state.message}
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button variant="outline" onClick={preview.retry}>
                Coba lagi
              </Button>
            </EmptyContent>
          </Empty>
        )}

        {data && rows.length === 0 && (
          <Card className="gap-0 p-8 text-center shadow-xs">
            <p className="font-medium">Belum ada stylist aktif.</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Tambahkan stylist di data staf, lalu atur gajinya di sini.
            </p>
          </Card>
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
            <span className="mb-3 block h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
              <span
                className="block h-full rounded-full bg-primary"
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
        <Card className="flex flex-row items-start gap-3 p-4 md:items-center shadow-none">
          <IconBadge icon={CircleAlert} tone="amber" className="size-9 bg-card" />
          <p className="text-sm">
            <span className="font-medium">{label} belum selesai.</span> Komisi masih bisa bertambah,
            jadi angka di bawah masih sementara. Buat rekap setelah tutup bulan.
          </p>
        </Card>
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
