import { useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { BellRing, CalendarDays, ChevronLeft, ChevronRight, CircleAlert, Plus } from "lucide-react";
import { toast } from "sonner";
import { BrandMark } from "@/components/brand";
import { IconBadge } from "@/components/stat-card";
import { Button } from "@/components/ui/button";
import { segmentedGroup, segmentedItem } from "@/components/ui/segmented";
import { Skeleton } from "@/components/ui/skeleton";
import { todayJakarta } from "@/features/member/birthday";
import { useRequest } from "@/hooks/use-request";
import { errorMessage } from "@/lib/errors";
import type { Appointment, AppointmentDay, AppointmentStatus, Id } from "@/types/api";
import {
  addDays,
  dayLabel,
  shortDayLabel,
  STATUS_LABEL,
  STATUS_ORDER,
  whatsappLink,
} from "./appointment";
import { AppointmentCard } from "./appointment-card";
import { AppointmentFormSheet } from "./appointment-form";
import { cancelAppointment, confirmAppointment, loadCalendar, loadDay } from "./api";
import { CancelDialog } from "./cancel-dialog";
import { MonthCalendar, WeekStrip } from "./day-calendar";

type Filter = AppointmentStatus | "ALL";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function openWhatsapp(appointment: Appointment) {
  window.open(whatsappLink(appointment), "_blank", "noopener,noreferrer");
}

/** Daftar reservasi / janji temu (mockup 07). Tanggal disimpan di `?tanggal=`. */
export function ReservasiPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const today = todayJakarta();
  const requested = params.get("tanggal");
  const date = requested && DATE_PATTERN.test(requested) ? requested : today;
  const [month, setMonth] = useState(date.slice(0, 7));
  const [filter, setFilter] = useState<Filter>("ALL");
  const [formOpen, setFormOpen] = useState(false);
  const [cancelling, setCancelling] = useState<Appointment | null>(null);
  const [busyId, setBusyId] = useState<Id | null>(null);
  const picker = useRef<HTMLInputElement>(null);

  const day = useRequest(`reservasi-${date}`, (signal) => loadDay(date, signal));
  const calendar = useRequest(`reservasi-kalender-${month}`, (signal) =>
    loadCalendar(month, signal),
  );
  const calendarDays = calendar.state.status === "success" ? calendar.state.data.days : [];

  function goTo(next: string) {
    if (!DATE_PATTERN.test(next)) return;
    setParams(next === today ? {} : { tanggal: next }, { replace: true });
    setMonth(next.slice(0, 7));
  }

  function refresh() {
    day.refresh();
    calendar.refresh();
  }

  async function confirm(appointment: Appointment) {
    setBusyId(appointment.id);
    try {
      const saved = await confirmAppointment(appointment.id);
      toast.success(`Reservasi ${saved.customerName} dikonfirmasi`, {
        description: "Kabari pelanggan bahwa jadwalnya sudah pasti.",
        action: { label: "Kirim WhatsApp", onClick: () => openWhatsapp(saved) },
        duration: 8000,
      });
      refresh();
    } catch (caught) {
      toast.error(errorMessage(caught, "Reservasi gagal dikonfirmasi."));
    } finally {
      setBusyId(null);
    }
  }

  async function cancel(reason: string) {
    if (!cancelling) return;
    const reject = cancelling.status === "NEW";
    setBusyId(cancelling.id);
    try {
      const saved = await cancelAppointment(cancelling.id, reason);
      toast.success(`Reservasi ${saved.customerName} ${reject ? "ditolak" : "dibatalkan"}`, {
        action: { label: "Kabari via WhatsApp", onClick: () => openWhatsapp(saved) },
        duration: 8000,
      });
      setCancelling(null);
      refresh();
    } catch (caught) {
      toast.error(errorMessage(caught, "Reservasi gagal diperbarui."));
    } finally {
      setBusyId(null);
    }
  }

  const data = day.state.status === "success" ? day.state.data : null;

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-7xl space-y-4 px-4 py-5 pb-28 md:space-y-5 md:px-6 md:pb-8">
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
                {date === today
                  ? "Hari ini"
                  : date === addDays(today, 1)
                    ? "Besok"
                    : date === addDays(today, -1)
                      ? "Kemarin"
                      : "Janji temu pelanggan"}
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Hari berikutnya"
              onClick={() => goTo(addDays(date, 1))}
            >
              <ChevronRight />
            </Button>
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
          </div>
          <div className="flex w-full items-center gap-2 sm:w-auto">
            {date !== today && (
              <Button variant="outline" onClick={() => goTo(today)}>
                Hari ini
              </Button>
            )}
            <Button className="flex-1 sm:flex-none" onClick={() => setFormOpen(true)}>
              <Plus />
              Catat Reservasi
            </Button>
          </div>
        </div>

        {data && data.pendingNew.total > 0 && (
          <PendingBanner
            pending={data.pendingNew}
            date={date}
            onOpen={(next) => {
              goTo(next);
              setFilter("NEW");
            }}
          />
        )}

        <div className="grid gap-4 md:gap-5 xl:grid-cols-[minmax(0,1fr)_320px] xl:items-start">
          <div className="min-w-0 space-y-4">
            <div className="xl:hidden">
              <WeekStrip date={date} today={today} days={calendarDays} onDate={goTo} />
            </div>

            {day.state.status === "loading" && <ListSkeleton />}
            {day.state.status === "error" && (
              <div className="flex flex-col items-center gap-3 rounded-xl border bg-card p-8 text-center shadow-card">
                <CircleAlert className="size-8 text-destructive" aria-hidden />
                <p className="text-muted-foreground">{day.state.message}</p>
                <Button onClick={day.retry}>Coba lagi</Button>
              </div>
            )}
            {data && (
              <DayList
                data={data}
                filter={filter}
                onFilter={setFilter}
                busyId={busyId}
                onConfirm={(appointment) => void confirm(appointment)}
                onCancel={setCancelling}
                onStart={(appointment) => navigate(`/kasir?reservasi=${appointment.id}`)}
                onAdd={() => setFormOpen(true)}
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
      </div>

      <AppointmentFormSheet
        open={formOpen}
        onOpenChange={setFormOpen}
        date={date}
        onSaved={(saved) => {
          setFormOpen(false);
          if (saved.date === date) refresh();
          else goTo(saved.date);
          setFilter("ALL");
        }}
      />
      <CancelDialog
        appointment={cancelling}
        saving={!!cancelling && busyId === cancelling.id}
        onClose={() => setCancelling(null)}
        onSubmit={(reason) => void cancel(reason)}
      />
    </div>
  );
}

function PendingBanner({
  pending,
  date,
  onOpen,
}: {
  pending: AppointmentDay["pendingNew"];
  date: string;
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
        <span className="font-semibold">{pending.total} reservasi baru</span> menunggu konfirmasi.
        Hubungi pelanggan via WhatsApp sebelum mengonfirmasi.
      </p>
      {elsewhere && (
        <Button variant="outline" className="bg-card" onClick={() => onOpen(pending.nextDate!)}>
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
  onCancel,
  onStart,
  onAdd,
}: {
  data: AppointmentDay;
  filter: Filter;
  onFilter: (filter: Filter) => void;
  busyId: Id | null;
  onConfirm: (appointment: Appointment) => void;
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

/** Jumlah reservasi per stylist pada tanggal ini (tanpa yang dibatalkan). Kapasitas belum diatur. */
function StaffLoad({ data }: { data: AppointmentDay }) {
  const max = Math.max(1, ...data.perStaff.map((row) => row.count));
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
              <div className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${(row.count / max) * 100}%` }}
                />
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
