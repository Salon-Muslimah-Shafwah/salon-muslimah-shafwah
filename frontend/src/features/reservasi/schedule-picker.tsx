import { useState } from "react";
import { cn } from "@/lib/utils";
import type { Id, ScheduleDay, ScheduleSlot } from "@/types/api";
import { dayLabel, dayParts, monthGrid, timeLabel } from "./appointment";
import { MonthHeader, WeekdayRow } from "./day-calendar";
import {
  DAY_STATE_LABEL,
  dayBookable,
  SLOT_STATE_LABEL,
  slotBookable,
  slotHour,
  usedWithout,
  type OwnSlot,
  type Schedule,
} from "./schedule";

const DAY_TONE: Record<ScheduleDay["state"], string> = {
  OPEN: "border-primary/20 bg-primary-soft text-primary",
  ALMOST: "border-warning/25 bg-tone-amber-soft text-warning",
  FULL: "border-transparent bg-muted text-muted-foreground",
  CLOSED: "border-dashed bg-card text-muted-foreground",
  PASSED: "border-transparent text-muted-foreground/60",
};

const LEGEND: [ScheduleDay["state"], string][] = [
  ["OPEN", "Kosong"],
  ["ALMOST", "Hampir penuh"],
  ["FULL", "Penuh"],
  ["CLOSED", "Tutup"],
];

/**
 * Kalender bulan berisi status tiap tanggal. Pelanggan hanya bisa memilih tanggal yang masih ada
 * tempat; kasir (`staff`) boleh memilih tanggal mana pun mulai hari ini.
 */
export function ScheduleCalendar({
  schedule,
  date,
  staff = false,
  onDate,
}: {
  schedule: Schedule;
  date: string;
  staff?: boolean;
  onDate: (date: string) => void;
}) {
  const [month, setMonth] = useState((date > schedule.today ? date : schedule.today).slice(0, 7));
  return (
    <div>
      <MonthHeader
        month={month}
        min={schedule.today.slice(0, 7)}
        max={schedule.lastDate.slice(0, 7)}
        onMonth={setMonth}
      />
      <table className="-mx-2 w-[calc(100%+1rem)] table-fixed border-collapse text-center text-sm sm:mx-0 sm:w-full">
        <WeekdayRow />
        <tbody>
          {monthGrid(month).map((week, row) => (
            <tr key={row}>
              {week.map((cell, column) => {
                if (!cell) return <td key={column} />;
                const day = schedule.days.get(cell);
                if (!day)
                  return (
                    <td key={cell} className="p-px sm:p-0.5">
                      <span className="flex h-13 items-center justify-center text-muted-foreground/50 tabular">
                        {Number(cell.slice(8))}
                      </span>
                    </td>
                  );
                const selected = cell === date;
                return (
                  <td key={cell} className="p-px sm:p-0.5">
                    <button
                      type="button"
                      disabled={!staff && !dayBookable(day)}
                      aria-pressed={selected}
                      aria-current={cell === schedule.today ? "date" : undefined}
                      aria-label={`${dayLabel(cell)}, ${
                        day.state === "ALMOST"
                          ? "hampir penuh"
                          : DAY_STATE_LABEL[day.state].toLowerCase()
                      }`}
                      onClick={() => onDate(cell)}
                      className={cn(
                        "flex h-13 w-full flex-col items-center justify-center gap-0.5 rounded-lg border transition-colors disabled:cursor-not-allowed",
                        selected
                          ? "border-primary bg-primary text-primary-foreground"
                          : cn(DAY_TONE[day.state], "enabled:hover:border-primary/60"),
                      )}
                    >
                      <span
                        className={cn(
                          "text-base leading-none font-semibold tabular",
                          cell === schedule.today && "underline underline-offset-4",
                        )}
                      >
                        {Number(cell.slice(8))}
                      </span>
                      <span className="text-[11px] leading-none">{DAY_STATE_LABEL[day.state]}</span>
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
        {LEGEND.map(([state, label]) => (
          <li key={state} className="inline-flex items-center gap-1.5">
            <span className={cn("size-3 rounded-[4px] border", DAY_TONE[state])} aria-hidden />
            {label}
          </li>
        ))}
      </ul>
    </div>
  );
}

const DAY_TEXT: Record<ScheduleDay["state"], string> = {
  OPEN: "text-primary",
  ALMOST: "text-warning",
  FULL: "",
  CLOSED: "",
  PASSED: "",
};

/** Deretan tanggal terdekat: digeser di HP, dua baris tujuh kolom mulai md. */
export function DayStrip({
  days,
  today,
  date,
  onDate,
}: {
  days: ScheduleDay[];
  today: string;
  date: string;
  onDate: (date: string) => void;
}) {
  return (
    <ul className="-mx-5 flex snap-x scroll-px-5 gap-2 overflow-x-auto px-5 py-1 scrollbar-none md:mx-0 md:grid md:grid-cols-7 md:overflow-visible md:px-0">
      {days.map((day) => {
        const { weekday, day: number, month } = dayParts(day.date);
        const selected = day.date === date;
        const bookable = dayBookable(day);
        return (
          <li key={day.date} className="shrink-0 snap-start">
            <button
              type="button"
              disabled={!bookable}
              aria-pressed={selected}
              aria-current={day.date === today ? "date" : undefined}
              aria-label={`${dayLabel(day.date)}, ${
                day.state === "ALMOST" ? "hampir penuh" : DAY_STATE_LABEL[day.state].toLowerCase()
              }`}
              onClick={() => onDate(day.date)}
              className={cn(
                "flex h-[5.25rem] w-[4.5rem] flex-col items-center justify-center gap-1 rounded-xl border transition-colors duration-150 md:w-full",
                selected
                  ? "border-primary bg-primary text-primary-foreground"
                  : bookable
                    ? "bg-card hover:border-primary/60"
                    : "cursor-not-allowed border-dashed text-muted-foreground",
              )}
            >
              <span className="text-xs leading-none">
                {day.date === today ? "Hari ini" : `${weekday}${number === "1" ? ` ${month}` : ""}`}
              </span>
              <span className="font-heading text-2xl leading-none font-bold tabular">{number}</span>
              <span
                className={cn("text-xs leading-none font-medium", !selected && DAY_TEXT[day.state])}
              >
                {DAY_STATE_LABEL[day.state]}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function staffLabel(slot: ScheduleSlot, date: string, capacity: number | null, own?: OwnSlot) {
  if (slot.state === "CLOSED") return "Tutup";
  return capacity === null ? "" : `${usedWithout(slot, date, own)}/${capacity} terisi`;
}

/** Jam di satu tanggal. `staffId` = stylist pilihan; jamnya tertutup bila ia sudah ada janji. */
export function SlotGrid({
  schedule,
  date,
  time,
  staffId,
  staff = false,
  own,
  onTime,
  className,
}: {
  schedule: Schedule;
  date: string;
  time: string;
  staffId: Id | "";
  staff?: boolean;
  own?: OwnSlot;
  onTime: (time: string) => void;
  className?: string;
}) {
  const slots = schedule.days.get(date)?.slots ?? [];
  return (
    <div className={cn("grid grid-cols-3 gap-2", className)}>
      {slots.map((slot) => {
        const selected = slotHour(time) === slot.time;
        const full =
          slot.state === "FULL" ||
          (staff &&
            schedule.capacity !== null &&
            usedWithout(slot, date, own) >= schedule.capacity);
        const busy = !!staffId && slot.busyStaff.includes(staffId);
        const label = staff
          ? staffLabel(slot, date, schedule.capacity, own)
          : busy && slotBookable(slot)
            ? "Ada janji"
            : SLOT_STATE_LABEL[slot.state];
        return (
          <button
            key={slot.time}
            type="button"
            disabled={!staff && !slotBookable(slot, staffId)}
            aria-pressed={selected}
            onClick={() => onTime(slot.time)}
            className={cn(
              "flex h-14 flex-col items-center justify-center gap-0.5 rounded-xl border bg-card transition-colors duration-150 enabled:hover:border-primary/50 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground",
              selected && "border-primary bg-primary text-primary-foreground",
            )}
          >
            <span className="font-heading text-lg leading-none font-bold tabular">
              {timeLabel(slot.time)}
            </span>
            <span
              className={cn(
                "text-xs leading-none tabular",
                !selected &&
                  (slot.state === "LAST" || (staff && (full || slot.state === "CLOSED"))
                    ? "font-medium text-warning"
                    : "text-muted-foreground"),
              )}
            >
              {label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
