import { cn } from "@/lib/utils";
import type { AppointmentCalendar, AppointmentStatus } from "@/types/api";
import { dayLabel, monthGrid, STATUS_LABEL, timeLabel } from "./appointment";
import { WeekdayRow } from "./day-calendar";
import { Card } from "@/components/ui/card";

/** Nama yang tampil di satu tanggal (layar lebar); sisanya "+n lagi". */
const NAMES_PER_DAY = 3;

const STATUS_DOT: Partial<Record<AppointmentStatus, string>> = {
  NEW: "bg-warning",
  CONFIRMED: "bg-primary",
  DONE: "bg-muted-foreground/50",
};

/** Seluruh booking satu bulan. Ketuk tanggal untuk membuka daftar harinya. */
export function MonthBoard({
  calendar,
  today,
  onDate,
}: {
  calendar: AppointmentCalendar;
  today: string;
  onDate: (date: string) => void;
}) {
  return (
    <Card role="region" aria-label="Booking sebulan" className="gap-0 p-2 shadow-xs sm:p-4">
      <table className="w-full table-fixed border-collapse text-sm">
        <WeekdayRow />
        <tbody>
          {monthGrid(calendar.month).map((week, row) => (
            <tr key={row}>
              {week.map((cell, column) =>
                cell ? (
                  <td key={cell} className="h-px p-0.5 align-top sm:p-1">
                    <DayCell calendar={calendar} date={cell} today={today} onDate={onDate} />
                  </td>
                ) : (
                  <td key={column} />
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 px-1 text-xs text-muted-foreground">
        {(["NEW", "CONFIRMED", "DONE"] as const).map((status) => (
          <li key={status} className="inline-flex items-center gap-1.5">
            <span className={cn("size-2 rounded-full", STATUS_DOT[status])} aria-hidden />
            {STATUS_LABEL[status]}
          </li>
        ))}
        <li className="inline-flex items-center gap-1.5">
          <span className="size-3 rounded-[4px] border border-dashed bg-muted" aria-hidden />
          Tutup
        </li>
      </ul>
    </Card>
  );
}

function DayCell({
  calendar,
  date,
  today,
  onDate,
}: {
  calendar: AppointmentCalendar;
  date: string;
  today: string;
  onDate: (date: string) => void;
}) {
  const info = calendar.days.find((day) => day.date === date);
  const closures = calendar.closures.filter((closure) => closure.date === date);
  const wholeDay = closures.find((closure) => closure.time === null);
  const total = info?.total ?? 0;
  const rows = info?.appointments ?? [];
  const label = [
    dayLabel(date),
    total ? `${total} reservasi` : "tidak ada reservasi",
    info?.newCount ? `${info.newCount} baru` : "",
    wholeDay
      ? `tutup${wholeDay.reason ? `, ${wholeDay.reason}` : ""}`
      : closures.length
        ? `${closures.length} jam tutup`
        : "",
  ];
  return (
    <button
      type="button"
      aria-label={label.filter(Boolean).join(", ")}
      aria-current={date === today ? "date" : undefined}
      onClick={() => onDate(date)}
      className={cn(
        "flex h-full min-h-16 w-full flex-col gap-1 rounded-lg border p-1.5 text-left transition-colors hover:border-primary/60 lg:min-h-28 lg:p-2",
        wholeDay && "border-dashed bg-muted",
        date < today && "opacity-60",
      )}
    >
      <span className="flex w-full flex-wrap items-center justify-between gap-1">
        <span
          className={cn(
            "inline-flex size-6 items-center justify-center rounded-full text-sm font-semibold tabular",
            date === today && "bg-primary text-primary-foreground",
          )}
        >
          {Number(date.slice(8))}
        </span>
        {wholeDay && <span className="text-[11px] font-medium text-muted-foreground">Tutup</span>}
      </span>
      {total > 0 && (
        <span className="flex items-center gap-1 text-xs font-medium tabular lg:hidden">
          <span
            className={cn(
              "size-2 shrink-0 rounded-full",
              info?.newCount ? "bg-warning" : "bg-primary",
            )}
            aria-hidden
          />
          {total}
        </span>
      )}
      <span className="hidden w-full flex-col gap-0.5 lg:flex">
        {rows.slice(0, NAMES_PER_DAY).map((row) => (
          <span key={row.id} className="flex min-w-0 items-center gap-1.5 text-xs">
            <span
              className={cn("size-2 shrink-0 rounded-full", STATUS_DOT[row.status])}
              aria-hidden
            />
            <span className="shrink-0 font-medium tabular">{timeLabel(row.time)}</span>
            <span className="truncate text-muted-foreground">{row.customerName}</span>
          </span>
        ))}
        {rows.length > NAMES_PER_DAY && (
          <span className="text-xs font-medium text-primary">
            +{rows.length - NAMES_PER_DAY} lagi
          </span>
        )}
        {!wholeDay && closures.length > 0 && (
          <span className="text-xs text-muted-foreground">{closures.length} jam tutup</span>
        )}
      </span>
    </button>
  );
}
