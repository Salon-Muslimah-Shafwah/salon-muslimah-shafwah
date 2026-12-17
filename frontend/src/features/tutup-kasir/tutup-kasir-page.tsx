import { useState } from "react";
import { useSearchParams } from "react-router";
import { ChevronLeft, ChevronRight, CircleAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { todayJakarta } from "@/features/member/birthday";
import { addDays, dayLabel } from "@/features/reservasi/appointment";
import { useRequest } from "@/hooks/use-request";
import type { ClosingDay } from "@/types/api";
import { loadClosingDay } from "./api";
import { ClosedSummary } from "./closed-summary";
import { closingTime } from "./closing";
import { ClosingForm } from "./closing-form";
import { ClosingHistory } from "./closing-history";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Tutup Kasir (mockup 14, R6). Tanggal disimpan di `?tanggal=`, default hari ini. */
export function TutupKasirPage() {
  const [params, setParams] = useSearchParams();
  const today = todayJakarta();
  const requested = params.get("tanggal");
  const date = requested && DATE_PATTERN.test(requested) && requested < today ? requested : today;
  const day = useRequest(`tutup-kasir-${date}`, (signal) => loadClosingDay(date, signal));
  const data = day.state.status === "success" ? day.state.data : null;

  function goTo(next: string) {
    if (!DATE_PATTERN.test(next) || next > today) return;
    setParams(next === today ? {} : { tanggal: next }, { replace: true });
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-7xl space-y-4 px-4 py-5 md:space-y-5 md:px-6 md:pb-8">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <div className="flex min-w-0 basis-full items-center gap-1 sm:flex-1 sm:basis-auto">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Hari sebelumnya"
              onClick={() => goTo(addDays(date, -1))}
            >
              <ChevronLeft />
            </Button>
            <div className="min-w-0 flex-1 px-1 text-center sm:flex-none sm:text-left">
              <h2 className="truncate text-lg leading-tight font-semibold md:text-xl">
                {dayLabel(date)}
              </h2>
              <p className="text-xs text-muted-foreground">
                {date === today ? "Hari ini" : "Tutup kasir tanggal lain"}
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Hari berikutnya"
              disabled={date >= today}
              onClick={() => goTo(addDays(date, 1))}
            >
              <ChevronRight />
            </Button>
          </div>
          <div className="flex w-full items-center justify-between gap-2 sm:w-auto">
            {data && <StatusChip data={data} />}
            {date !== today && (
              <Button variant="outline" onClick={() => goTo(today)}>
                Hari ini
              </Button>
            )}
          </div>
        </div>

        {day.state.status === "loading" && <PageSkeleton />}
        {day.state.status === "error" && (
          <div className="flex flex-col items-center gap-3 rounded-xl border bg-card p-8 text-center shadow-card">
            <CircleAlert className="size-8 text-destructive" aria-hidden />
            <p className="text-muted-foreground">{day.state.message}</p>
            <Button onClick={day.retry}>Coba lagi</Button>
          </div>
        )}
        {data && (
          <DayContent
            // Form dibuat ulang saat pindah tanggal atau setelah tersimpan.
            key={`${data.date}-${data.closing?.id ?? "baru"}-${data.closing?.updatedAt ?? ""}`}
            data={data}
            onSaved={day.refresh}
          />
        )}
        {data && <ClosingHistory data={data} onOpen={goTo} />}
      </div>
    </div>
  );
}

function DayContent({ data, onSaved }: { data: ClosingDay; onSaved: () => void }) {
  const [correcting, setCorrecting] = useState(false);
  if (data.closing && !correcting)
    return (
      <ClosedSummary data={data} closing={data.closing} onCorrect={() => setCorrecting(true)} />
    );
  if (!data.closing && data.date < data.firstDate)
    return (
      <p className="rounded-xl border bg-card p-6 text-center text-muted-foreground shadow-card">
        Tanggal ini lebih dari 30 hari lalu dan tidak ditutup. Tutup kasir hanya bisa dicatat sampai
        30 hari ke belakang.
      </p>
    );
  return (
    <ClosingForm
      data={data}
      editing={correcting ? data.closing : null}
      onSaved={() => {
        setCorrecting(false);
        onSaved();
      }}
      onCancel={() => setCorrecting(false)}
    />
  );
}

function StatusChip({ data }: { data: ClosingDay }) {
  if (data.closing)
    return <Badge variant="success">Ditutup {closingTime(data.closing.createdAt)}</Badge>;
  return <Badge variant="warning">Belum ditutup</Badge>;
}

function PageSkeleton() {
  return (
    <div className="space-y-4" role="status" aria-label="Memuat tutup kasir">
      <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <Skeleton className="h-40 rounded-2xl" />
        <Skeleton className="h-40 rounded-2xl" />
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,11fr)_minmax(0,9fr)]">
        <Skeleton className="h-72" />
        <Skeleton className="h-96" />
      </div>
    </div>
  );
}
