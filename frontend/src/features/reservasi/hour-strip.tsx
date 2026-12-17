import { useState } from "react";
import { CalendarOff, Lock, LockOpen, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import type { AppointmentClosure, AppointmentDay } from "@/types/api";
import { timeLabel } from "./appointment";
import { Card } from "@/components/ui/card";

type Hour = AppointmentDay["hours"][number];

/** Terisi berapa tiap jam dibanding kuota. Ketuk jam untuk mencatat reservasi atau menutupnya. */
export function HourStrip({
  data,
  editable,
  busy,
  onAdd,
  onClose,
  onReopen,
}: {
  data: AppointmentDay;
  /** false untuk tanggal yang sudah lewat. */
  editable: boolean;
  busy: boolean;
  onAdd: (time: string) => void;
  onClose: (time: string) => void;
  onReopen: (closure: AppointmentClosure) => void;
}) {
  return (
    <Card role="region" aria-labelledby="hour-strip-title" className="gap-0 p-4 shadow-xs">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h3 id="hour-strip-title" className="font-semibold">
          Isi per jam
        </h3>
        <p className="text-xs text-muted-foreground">Kuota {data.capacity} reservasi per jam</p>
      </div>
      {data.closure && (
        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-lg border border-dashed bg-muted px-3 py-2.5 text-sm">
          <CalendarOff className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <p className="min-w-0 flex-1">
            <span className="font-medium">Ditutup seharian</span>
            {data.closure.reason && ` · ${data.closure.reason}`}
          </p>
          {editable && (
            <Button
              variant="outline"
              className="bg-card"
              disabled={busy}
              onClick={() => onReopen(data.closure!)}
            >
              <LockOpen />
              Buka lagi
            </Button>
          )}
        </div>
      )}
      <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-9">
        {data.hours.map((hour) => (
          <li key={hour.time}>
            {editable ? (
              <HourMenu
                hour={hour}
                capacity={data.capacity}
                closedDay={!!data.closure}
                busy={busy}
                onAdd={onAdd}
                onClose={onClose}
                onReopen={onReopen}
              />
            ) : (
              <div className={cn(tile, "bg-card")}>
                <HourInfo hour={hour} capacity={data.capacity} closedDay={!!data.closure} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}

const tile = "flex h-16 w-full flex-col justify-center gap-2 rounded-lg border px-2.5 text-left";

function HourInfo({
  hour,
  capacity,
  closedDay,
}: {
  hour: Hour;
  capacity: number;
  closedDay: boolean;
}) {
  const closed = closedDay || !!hour.closure;
  const full = hour.bookable && hour.used >= capacity;
  return (
    <>
      <span className="leading-none font-semibold tabular">{timeLabel(hour.time)}</span>
      <span className="flex items-center gap-1.5">
        {!(closed && !hour.used) && (
          <span className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-muted" aria-hidden>
            <span
              className={cn("block h-full rounded-full", full ? "bg-warning" : "bg-primary")}
              style={{ width: `${Math.min(hour.used / capacity, 1) * 100}%` }}
            />
          </span>
        )}
        <span
          className={cn(
            "text-xs leading-none tabular",
            full || closed ? "font-medium text-warning" : "text-muted-foreground",
          )}
        >
          {closed && !hour.used
            ? "Tutup"
            : hour.bookable
              ? `${hour.used}/${capacity}`
              : `${hour.used}`}
          <span className="sr-only"> terisi{closed ? ", ditutup" : full ? ", penuh" : ""}</span>
        </span>
      </span>
    </>
  );
}

function HourMenu({
  hour,
  capacity,
  closedDay,
  busy,
  onAdd,
  onClose,
  onReopen,
}: {
  hour: Hour;
  capacity: number;
  closedDay: boolean;
  busy: boolean;
  onAdd: (time: string) => void;
  onClose: (time: string) => void;
  onReopen: (closure: AppointmentClosure) => void;
}) {
  const [open, setOpen] = useState(false);
  const run = (action: () => void) => () => {
    setOpen(false);
    action();
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            tile,
            "transition-colors hover:border-primary/60",
            closedDay || hour.closure ? "border-dashed bg-muted" : "bg-card",
          )}
        >
          <HourInfo hour={hour} capacity={capacity} closedDay={closedDay} />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-60 gap-1 p-2">
        <p className="px-2 pt-1 pb-1.5 text-sm">
          <span className="font-semibold">Jam {timeLabel(hour.time)}</span>
          <span className="block text-xs text-muted-foreground">
            {hour.closure
              ? `Ditutup${hour.closure.reason ? ` · ${hour.closure.reason}` : ""}`
              : `${hour.used} reservasi`}
          </span>
        </p>
        <Button
          variant="ghost"
          className="w-full justify-start"
          onClick={run(() => onAdd(hour.time))}
        >
          <Plus />
          Catat reservasi
        </Button>
        {hour.closure ? (
          <Button
            variant="ghost"
            className="w-full justify-start"
            disabled={busy}
            onClick={run(() => onReopen(hour.closure!))}
          >
            <LockOpen />
            Buka lagi jam ini
          </Button>
        ) : (
          hour.bookable &&
          !closedDay && (
            <Button
              variant="ghost"
              className="w-full justify-start"
              onClick={run(() => onClose(hour.time))}
            >
              <Lock />
              Tutup jam ini
            </Button>
          )
        )}
      </PopoverContent>
    </Popover>
  );
}
