import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { AppointmentCalendar } from "@/types/api";
import {
  addDays,
  dayLabel,
  dayParts,
  monthGrid,
  monthLabel,
  shiftMonth,
  weekStart,
} from "./appointment";

const WEEKDAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

type Days = AppointmentCalendar["days"];

/** Nama bulan dengan tombol pindah; `min`/`max` membatasi bulan yang bisa dibuka. */
export function MonthHeader({
  month,
  min,
  max,
  onMonth,
}: {
  month: string;
  min?: string;
  max?: string;
  onMonth: (month: string) => void;
}) {
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <h3 className="font-semibold" aria-live="polite">
        {monthLabel(month)}
      </h3>
      <div className="flex gap-1">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Bulan sebelumnya"
          disabled={!!min && month <= min}
          onClick={() => onMonth(shiftMonth(month, -1))}
        >
          <ChevronLeft />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Bulan berikutnya"
          disabled={!!max && month >= max}
          onClick={() => onMonth(shiftMonth(month, 1))}
        >
          <ChevronRight />
        </Button>
      </div>
    </div>
  );
}

export function WeekdayRow() {
  return (
    <thead>
      <tr>
        {WEEKDAYS.map((day) => (
          <th key={day} scope="col" className="pb-1 text-xs font-medium text-muted-foreground">
            {day}
          </th>
        ))}
      </tr>
    </thead>
  );
}

function dayInfo(days: Days, date: string) {
  return days.find((day) => day.date === date);
}

function dayAria(date: string, info?: Days[number]) {
  if (!info) return `${dayLabel(date)}, tidak ada reservasi`;
  return `${dayLabel(date)}, ${info.total} reservasi${info.newCount ? `, ${info.newCount} baru` : ""}`;
}

/** Titik di bawah tanggal: merah muda bila ada reservasi Baru, hijau bila semua sudah ditangani. */
function Dot({ info, selected }: { info?: Days[number]; selected: boolean }) {
  if (!info) return <span className="size-1.5" aria-hidden />;
  return (
    <span
      aria-hidden
      className={cn(
        "size-1.5 rounded-full",
        selected ? "bg-primary-foreground" : info.newCount ? "bg-brand-pink" : "bg-primary",
      )}
    />
  );
}

/** Kalender bulan di panel kanan (xl). */
export function MonthCalendar({
  month,
  date,
  today,
  days,
  onMonth,
  onDate,
}: {
  month: string;
  date: string;
  today: string;
  days: Days;
  onMonth: (month: string) => void;
  onDate: (date: string) => void;
}) {
  return (
    <section aria-label="Kalender reservasi" className="rounded-xl border bg-card p-4 shadow-card">
      <MonthHeader month={month} onMonth={onMonth} />
      <table className="w-full table-fixed border-collapse text-center text-sm">
        <WeekdayRow />
        <tbody>
          {monthGrid(month).map((week, row) => (
            <tr key={row}>
              {week.map((cell, column) => {
                if (!cell) return <td key={column} />;
                const info = dayInfo(days, cell);
                const selected = cell === date;
                return (
                  <td key={cell} className="p-0.5">
                    <button
                      type="button"
                      onClick={() => onDate(cell)}
                      aria-label={dayAria(cell, info)}
                      aria-pressed={selected}
                      className={cn(
                        "mx-auto flex h-10 w-full max-w-10 flex-col items-center justify-center gap-0.5 rounded-lg tabular transition-colors",
                        selected
                          ? "bg-primary font-semibold text-primary-foreground"
                          : "hover:bg-muted",
                        !selected &&
                          cell === today &&
                          "font-semibold text-primary ring-1 ring-primary/40",
                      )}
                    >
                      {Number(cell.slice(8))}
                      <Dot info={info} selected={selected} />
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-brand-pink" aria-hidden />
          Ada reservasi baru
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-primary" aria-hidden />
          Terjadwal
        </span>
      </p>
    </section>
  );
}

/** Strip Senin–Minggu di atas daftar untuk layar di bawah xl. */
export function WeekStrip({
  date,
  today,
  days,
  onDate,
}: {
  date: string;
  today: string;
  days: Days;
  onDate: (date: string) => void;
}) {
  const start = weekStart(date);
  const week = Array.from({ length: 7 }, (_, index) => addDays(start, index));
  return (
    <div
      className="grid grid-cols-7 gap-1 rounded-xl border bg-card p-1.5 shadow-xs"
      role="group"
      aria-label="Minggu ini"
    >
      {week.map((day) => {
        const parts = dayParts(day);
        const info = dayInfo(days, day);
        const selected = day === date;
        return (
          <button
            key={day}
            type="button"
            onClick={() => onDate(day)}
            aria-pressed={selected}
            aria-label={dayAria(day, info)}
            className={cn(
              "flex h-16 flex-col items-center justify-center gap-0.5 rounded-lg text-sm tabular transition-colors",
              selected ? "bg-primary text-primary-foreground" : "hover:bg-muted",
              !selected && day === today && "text-primary ring-1 ring-primary/40",
            )}
          >
            <span className={cn("text-xs", selected ? "opacity-90" : "text-muted-foreground")}>
              {parts.weekday}
            </span>
            <span className="text-base leading-none font-semibold">{parts.day}</span>
            <Dot info={info} selected={selected} />
          </button>
        );
      })}
    </div>
  );
}
