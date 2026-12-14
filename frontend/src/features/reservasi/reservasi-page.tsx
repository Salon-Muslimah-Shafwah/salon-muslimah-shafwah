import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import {
  BellRing,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Plus,
  Settings2,
  TriangleAlert,
} from "lucide-react";
import { toast } from "sonner";
import { BrandMark } from "@/components/brand";
import { IconBadge } from "@/components/stat-card";
import { Button } from "@/components/ui/button";
import { segmentedGroup, segmentedItem } from "@/components/ui/segmented";
import { Skeleton } from "@/components/ui/skeleton";
import { todayJakarta } from "@/features/member/birthday";
import { loadWhatsapp } from "@/features/whatsapp/api";
import { automaticNotice, canSend, inQueue } from "@/features/whatsapp/whatsapp";
import { useRequest } from "@/hooks/use-request";
import { errorMessage } from "@/lib/errors";
import { cn } from "@/lib/utils";
import type {
  Appointment,
  AppointmentClosure,
  AppointmentDay,
  AppointmentStatus,
  Id,
} from "@/types/api";
import {
  addDays,
  dayLabel,
  monthLabel,
  shiftMonth,
  shortDayLabel,
  STATUS_LABEL,
  STATUS_ORDER,
  timeLabel,
  whatsappLink,
} from "./appointment";
import { AppointmentCard } from "./appointment-card";
import { AppointmentFormSheet } from "./appointment-form";
import {
  cancelAppointment,
  confirmAppointment,
  loadCalendar,
  loadDay,
  reopenSchedule,
} from "./api";
import { CancelDialog } from "./cancel-dialog";
import { MonthCalendar, WeekStrip } from "./day-calendar";
import { HourStrip } from "./hour-strip";
import { MonthBoard } from "./month-board";
import { RescheduleSheet } from "./reschedule-sheet";
import { ScheduleSettingsSheet, type ClosurePreset } from "./schedule-settings";

type Filter = AppointmentStatus | "ALL";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function openWhatsapp(appointment: Appointment) {
  window.open(whatsappLink(appointment), "_blank", "noopener,noreferrer");
}

function relativeDay(date: string, today: string) {
  if (date === today) return "Hari ini";
  if (date === addDays(today, 1)) return "Besok";
  if (date === addDays(today, -1)) return "Kemarin";
  return "Janji temu pelanggan";
}

/**
 * Reservasi / janji temu (mockup 07). Tampilan Hari: isi per jam dan daftar. Tampilan Bulan: semua
 * booking sebulan. Disimpan di `?tanggal=` dan `?tampilan=bulan`.
 */
export function ReservasiPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const today = todayJakarta();
  const requested = params.get("tanggal");
  const date = requested && DATE_PATTERN.test(requested) ? requested : today;
  const monthView = params.get("tampilan") === "bulan";
  const [month, setMonth] = useState(date.slice(0, 7));
  const [filter, setFilter] = useState<Filter>("ALL");
  const [adding, setAdding] = useState<{ time: string } | null>(null);
  const [moving, setMoving] = useState<Appointment | null>(null);
  const [settings, setSettings] = useState<ClosurePreset | null>(null);
  const [reopening, setReopening] = useState(false);
  const [cancelling, setCancelling] = useState<Appointment | null>(null);
  const [busyId, setBusyId] = useState<Id | null>(null);
  const picker = useRef<HTMLInputElement>(null);

  const day = useRequest(`reservasi-${date}`, (signal) => loadDay(date, signal));
  const calendar = useRequest(`reservasi-kalender-${month}`, (signal) =>
    loadCalendar(month, signal),
  );
  const calendarDays = calendar.state.status === "success" ? calendar.state.data.days : [];
  const whatsapp = useRequest("reservasi-whatsapp", loadWhatsapp);
  const overview =
    whatsapp.state.status === "success" && whatsapp.state.data.enabled ? whatsapp.state.data : null;
  // Pesan terkirim beberapa detik setelah disimpan; statusnya di kartu ikut diperbarui.
  const sending =
    !!overview &&
    canSend(overview) &&
    day.state.status === "success" &&
    day.state.data.appointments.some((item) => inQueue(item.whatsapp));
  const refreshDay = useEffectEvent(() => day.refresh());
  useEffect(() => {
    if (!sending) return;
    const timer = window.setInterval(() => refreshDay(), 5_000);
    return () => window.clearInterval(timer);
  }, [sending]);

  function goTo(next: string) {
    if (!DATE_PATTERN.test(next)) return;
    setParams(next === today ? {} : { tanggal: next }, { replace: true });
    setMonth(next.slice(0, 7));
  }

  function showView(view: "hari" | "bulan") {
    setMonth(date.slice(0, 7));
    setParams(
      {
        ...(date === today ? {} : { tanggal: date }),
        ...(view === "bulan" ? { tampilan: "bulan" } : {}),
      },
      { replace: true },
    );
  }

  function refresh() {
    day.refresh();
    calendar.refresh();
  }

  /** Setelah mencatat atau memindah reservasi: buka harinya. */
  function show(target: string) {
    if (target === date) day.refresh();
    calendar.refresh();
    goTo(target);
    setFilter("ALL");
  }

  async function reopen(closure: AppointmentClosure) {
    setReopening(true);
    try {
      await reopenSchedule(closure.id);
      toast.success(
        `${dayLabel(closure.date)}${closure.time ? ` jam ${timeLabel(closure.time)}` : ""} dibuka lagi`,
      );
      refresh();
    } catch (caught) {
      toast.error(errorMessage(caught, "Jadwal gagal dibuka lagi."));
    } finally {
      setReopening(false);
    }
  }

  /** Pesan otomatis jalan sendiri; tombol manual ditawarkan bila pelanggan belum tentu terkabari. */
  function announce(before: Appointment, saved: Appointment, title: string, detail?: string) {
    const automatic = automaticNotice(before, saved, overview);
    toast.success(title, {
      description: [detail, automatic?.text].filter(Boolean).join(" ") || undefined,
      ...(automatic?.manual === false
        ? {}
        : { action: { label: "Kirim WhatsApp", onClick: () => openWhatsapp(saved) } }),
      duration: 8000,
    });
    // Sambungan bisa berubah sejak halaman dibuka.
    if (overview) whatsapp.refresh();
  }

  async function confirm(appointment: Appointment) {
    setBusyId(appointment.id);
    try {
      const saved = await confirmAppointment(appointment.id);
      announce(
        appointment,
        saved,
        `Reservasi ${saved.customerName} dikonfirmasi`,
        saved.whatsapp ? undefined : "Kabari pelanggan bahwa jadwalnya sudah pasti.",
      );
      refresh();
    } catch (caught) {
      toast.error(errorMessage(caught, "Reservasi gagal dikonfirmasi."));
    } finally {
      setBusyId(null);
    }
  }

  async function cancel(reason: string, notify: boolean) {
    if (!cancelling) return;
    const reject = cancelling.status === "NEW";
    setBusyId(cancelling.id);
    try {
      const saved = await cancelAppointment(cancelling.id, reason, notify);
      announce(
        cancelling,
        saved,
        `Reservasi ${saved.customerName} ${reject ? "ditolak" : "dibatalkan"}`,
      );
      setCancelling(null);
      refresh();
    } catch (caught) {
      toast.error(errorMessage(caught, "Reservasi gagal diperbarui."));
    } finally {
      setBusyId(null);
    }
  }

  const data = day.state.status === "success" ? day.state.data : null;
  const monthTotal = calendarDays.reduce((sum, item) => sum + item.total, 0);
  const monthNew = calendarDays.reduce((sum, item) => sum + item.newCount, 0);
  const monthSummary = `${monthTotal} reservasi${monthNew ? `, ${monthNew} menunggu konfirmasi` : ""}`;

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-7xl space-y-4 px-4 py-5 pb-28 md:space-y-5 md:px-6 md:pb-8">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <div className="flex min-w-0 basis-full items-center gap-1 lg:flex-1 lg:basis-auto">
            <Button
              variant="ghost"
              size="icon"
              aria-label={monthView ? "Bulan sebelumnya" : "Hari sebelumnya"}
              onClick={() =>
                monthView ? setMonth(shiftMonth(month, -1)) : goTo(addDays(date, -1))
              }
            >
              <ChevronLeft />
            </Button>
            <div className="min-w-0 flex-1 px-1 text-center lg:flex-none lg:text-left">
              <h2 className="truncate text-lg leading-tight font-semibold md:text-xl">
                {monthView ? monthLabel(month) : dayLabel(date)}
              </h2>
              <p className="text-xs text-muted-foreground" aria-live="polite">
                {monthView ? monthSummary : relativeDay(date, today)}
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              aria-label={monthView ? "Bulan berikutnya" : "Hari berikutnya"}
              onClick={() => (monthView ? setMonth(shiftMonth(month, 1)) : goTo(addDays(date, 1)))}
            >
              <ChevronRight />
            </Button>
            {!monthView && (
              <span className="relative">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Pilih tanggal"
                  onClick={() => picker.current?.showPicker?.()}
                >
                  <CalendarDays />
                </Button>
                <input
                  ref={picker}
                  type="date"
                  tabIndex={-1}
                  aria-hidden
                  className="pointer-events-none absolute inset-0 opacity-0"
                  value={date}
                  onChange={(event) => goTo(event.target.value)}
                />
              </span>
            )}
          </div>
          <div className="flex w-full flex-wrap items-center gap-2 lg:w-auto">
            <div className={segmentedGroup} role="group" aria-label="Tampilan">
              {(["hari", "bulan"] as const).map((view) => (
                <button
                  key={view}
                  type="button"
                  aria-pressed={monthView === (view === "bulan")}
                  className={segmentedItem(monthView === (view === "bulan"))}
                  onClick={() => showView(view)}
                >
                  {view === "hari" ? "Hari" : "Bulan"}
                </button>
              ))}
            </div>
            {(monthView ? month !== today.slice(0, 7) : date !== today) && (
              <Button
                variant="outline"
                onClick={() => (monthView ? setMonth(today.slice(0, 7)) : goTo(today))}
              >
                {monthView ? "Bulan ini" : "Hari ini"}
              </Button>
            )}
            <Button
              variant="outline"
              onClick={() => setSettings({ date: date < today ? today : date, time: null })}
            >
              <Settings2 />
              Atur Jadwal
            </Button>
            <Button className="flex-1 lg:flex-none" onClick={() => setAdding({ time: "" })}>
              <Plus />
              Catat Reservasi
            </Button>
          </div>
        </div>

        {overview && !canSend(overview) && (
          <p
            role="status"
            className="flex items-start gap-2 rounded-xl border border-warning/30 bg-tone-amber-soft px-4 py-3 text-sm text-warning"
          >
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>
              {overview.restriction
                ? "WhatsApp membatasi nomor salon, jadi pesan otomatis berhenti."
                : "WhatsApp otomatis belum terhubung, jadi pesan menunggu di antrean."}{" "}
              <Link to="/whatsapp" className="font-medium underline underline-offset-4">
                Buka WhatsApp
              </Link>
            </span>
          </p>
        )}

        {data && data.pendingNew.total > 0 && (
          <PendingBanner
            pending={data.pendingNew}
            automatic={
              !!overview &&
              canSend(overview) &&
              overview.settings.sendConfirmed &&
              overview.settings.sendCancelled
            }
            date={monthView ? null : date}
            onOpen={(next) => {
              goTo(next);
              setFilter("NEW");
            }}
          />
        )}

        {monthView ? (
          <>
            {calendar.state.status === "loading" && (
              <Skeleton
                className="h-[32rem] rounded-xl"
                role="status"
                aria-label="Memuat kalender"
              />
            )}
            {calendar.state.status === "error" && (
              <LoadError message={calendar.state.message} onRetry={calendar.retry} />
            )}
            {calendar.state.status === "success" && (
              <MonthBoard calendar={calendar.state.data} today={today} onDate={goTo} />
            )}
          </>
        ) : (
          <div className="grid gap-4 md:gap-5 xl:grid-cols-[minmax(0,1fr)_320px] xl:items-start">
            <div className="min-w-0 space-y-4">
              <div className="xl:hidden">
                <WeekStrip date={date} today={today} days={calendarDays} onDate={goTo} />
              </div>

              {day.state.status === "loading" && <ListSkeleton />}
              {day.state.status === "error" && (
                <LoadError message={day.state.message} onRetry={day.retry} />
              )}
              {data && (
                <HourStrip
                  data={data}
                  editable={date >= today}
                  busy={reopening}
                  onAdd={(time) => setAdding({ time })}
                  onClose={(time) => setSettings({ date, time })}
                  onReopen={(closure) => void reopen(closure)}
                />
              )}
              {data && (
                <DayList
                  data={data}
                  filter={filter}
                  onFilter={setFilter}
                  busyId={busyId}
                  onConfirm={(appointment) => void confirm(appointment)}
                  onReschedule={setMoving}
                  onCancel={setCancelling}
                  onStart={(appointment) => navigate(`/kasir?reservasi=${appointment.id}`)}
                  onAdd={() => setAdding({ time: "" })}
                />
              )}
            </div>

            <aside className="space-y-4">
              <div className="hidden xl:block">
                <MonthCalendar
                  month={month}
                  date={date}
                  today={today}
                  days={calendarDays}
                  onMonth={setMonth}
                  onDate={goTo}
                />
              </div>
              {data && <StaffLoad data={data} />}
            </aside>
          </div>
        )}
      </div>

      <AppointmentFormSheet
        open={!!adding}
        onOpenChange={(open) => !open && setAdding(null)}
        date={date}
        time={adding?.time ?? ""}
        onSaved={(saved) => {
          setAdding(null);
          show(saved.date);
        }}
      />
      <RescheduleSheet
        appointment={moving}
        automatic={!!overview?.settings.sendRescheduled}
        onClose={() => setMoving(null)}
        onSaved={(before, saved) => {
          setMoving(null);
          announce(
            before,
            saved,
            `Jadwal ${saved.customerName} diubah`,
            `${dayLabel(saved.date)} pukul ${timeLabel(saved.time)}.`,
          );
          show(saved.date);
        }}
      />
      <ScheduleSettingsSheet
        preset={settings}
        busy={reopening}
        onClose={() => setSettings(null)}
        onChanged={refresh}
        onReopen={reopen}
      />
      <CancelDialog
        appointment={cancelling}
        automatic={!!overview?.settings.sendCancelled}
        saving={!!cancelling && busyId === cancelling.id}
        onClose={() => setCancelling(null)}
        onSubmit={(reason, notify) => void cancel(reason, notify)}
      />
    </div>
  );
}

function PendingBanner({
  pending,
  automatic,
  date,
  onOpen,
}: {
  pending: AppointmentDay["pendingNew"];
  /** Pesan WhatsApp otomatis siap dikirim. */
  automatic: boolean;
  /** Tanggal yang sedang dibuka; null di tampilan Bulan. */
  date: string | null;
  onOpen: (date: string) => void;
}) {
  const elsewhere = pending.nextDate && pending.nextDate !== date;
  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-3 rounded-xl border border-warning/30 bg-tone-amber-soft px-4 py-3"
    >
      <IconBadge icon={BellRing} tone="amber" className="size-9" />
      <p className="min-w-0 flex-1 text-sm">
        <span className="font-semibold">{pending.total} reservasi baru</span> menunggu konfirmasi.{" "}
        {automatic
          ? "Pelanggan dikabari otomatis setelah dikonfirmasi atau ditolak."
          : "Hubungi pelanggan via WhatsApp sebelum mengonfirmasi."}
      </p>
      {elsewhere && (
        <Button
          variant="outline"
          className="w-full bg-card sm:w-auto"
          onClick={() => onOpen(pending.nextDate!)}
        >
          Lihat {shortDayLabel(pending.nextDate!)}
        </Button>
      )}
    </div>
  );
}

function DayList({
  data,
  filter,
  onFilter,
  busyId,
  onConfirm,
  onReschedule,
  onCancel,
  onStart,
  onAdd,
}: {
  data: AppointmentDay;
  filter: Filter;
  onFilter: (filter: Filter) => void;
  busyId: Id | null;
  onConfirm: (appointment: Appointment) => void;
  onReschedule: (appointment: Appointment) => void;
  onCancel: (appointment: Appointment) => void;
  onStart: (appointment: Appointment) => void;
  onAdd: () => void;
}) {
  const total = data.appointments.length;
  const rows =
    filter === "ALL" ? data.appointments : data.appointments.filter((a) => a.status === filter);
  const tabs: [Filter, string, number][] = [
    ["ALL", "Semua", total],
    ...STATUS_ORDER.map((status): [Filter, string, number] => [
      status,
      STATUS_LABEL[status],
      data.counts[status],
    ]),
  ];

  return (
    <section aria-label="Daftar reservasi" className="space-y-3">
      <div className={segmentedGroup} role="group" aria-label="Status reservasi">
        {tabs.map(([value, label, count]) => (
          <button
            key={value}
            type="button"
            aria-pressed={filter === value}
            className={segmentedItem(filter === value)}
            onClick={() => onFilter(value)}
          >
            {value === "NEW" && count > 0 && (
              <span className="size-2 rounded-full bg-warning" aria-hidden />
            )}
            {label}
            <span className="text-xs tabular opacity-70">{count}</span>
          </button>
        ))}
      </div>

      {!total ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed bg-card px-6 py-14 text-center">
          <BrandMark className="size-10 text-primary/40" />
          <p className="font-medium">Belum ada reservasi untuk tanggal ini.</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            Reservasi dari formulir web dan chatbot muncul otomatis. Janji temu lewat WhatsApp atau
            telepon bisa dicatat manual.
          </p>
          <Button variant="outline" onClick={onAdd}>
            <Plus />
            Catat Reservasi
          </Button>
        </div>
      ) : !rows.length ? (
        <p className="rounded-xl border bg-card px-6 py-10 text-center text-muted-foreground">
          Tidak ada reservasi berstatus {STATUS_LABEL[filter as AppointmentStatus].toLowerCase()}{" "}
          pada tanggal ini.
        </p>
      ) : (
        <ul className="space-y-3">
          {rows.map((appointment) => (
            <li key={appointment.id}>
              <AppointmentCard
                appointment={appointment}
                busy={busyId === appointment.id}
                onConfirm={() => onConfirm(appointment)}
                onReschedule={() => onReschedule(appointment)}
                onCancel={() => onCancel(appointment)}
                onStart={() => onStart(appointment)}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Jumlah reservasi per stylist pada tanggal ini (tanpa yang dibatalkan). */
function StaffLoad({ data }: { data: AppointmentDay }) {
  // Satu ruas = satu reservasi; minimal empat ruas supaya satu janji tidak tampak penuh.
  const cells = Math.max(4, ...data.perStaff.map((row) => row.count));
  return (
    <section
      aria-labelledby="staff-load-title"
      className="rounded-xl border bg-card p-4 shadow-card"
    >
      <h3 id="staff-load-title" className="font-semibold">
        Per stylist
      </h3>
      <p className="text-xs text-muted-foreground">Reservasi aktif dan selesai pada tanggal ini</p>
      {data.perStaff.length ? (
        <ul className="mt-3 space-y-3">
          {data.perStaff.map((row) => (
            <li key={row.staffId ?? "bebas"} className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <span className={row.staffId ? "font-medium" : "text-muted-foreground"}>
                  {row.staffId ? row.name : "Stylist bebas"}
                </span>
                <span className="tabular">{row.count} reservasi</span>
              </div>
              <div className="flex gap-1" aria-hidden>
                {Array.from({ length: cells }, (_, index) => (
                  <span
                    key={index}
                    className={cn(
                      "h-2 flex-1 rounded-full",
                      index < row.count ? "bg-primary" : "bg-muted",
                    )}
                  />
                ))}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">Belum ada stylist yang dipesan.</p>
      )}
    </section>
  );
}

function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border bg-card p-8 text-center shadow-card">
      <CircleAlert className="size-8 text-destructive" aria-hidden />
      <p className="text-muted-foreground">{message}</p>
      <Button onClick={onRetry}>Coba lagi</Button>
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="space-y-3" role="status" aria-label="Memuat reservasi">
      <Skeleton className="h-12 rounded-lg" />
      {[0, 1, 2].map((index) => (
        <Skeleton key={index} className="h-40 rounded-xl" />
      ))}
    </div>
  );
}
