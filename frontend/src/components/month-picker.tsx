import { useState } from "react";
import { CalendarIcon, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { MONTHS_SHORT, monthButtonLabel } from "@/lib/date-value";
import { cn } from "@/lib/utils";

/** Pemilih bulan gaya shadcn: Popover berisi tahun dan 12 bulan. Nilai YYYY-MM. */
export function MonthPicker({
  id,
  value,
  onChange,
  max,
  placeholder = "Pilih bulan",
  className,
  ...aria
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  max?: string;
  placeholder?: string;
  className?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
  "aria-label"?: string;
}) {
  const [open, setOpen] = useState(false);
  const currentYear = Number(value.slice(0, 4)) || new Date().getFullYear();
  const [year, setYear] = useState(currentYear);
  const maxYear = max ? Number(max.slice(0, 4)) : Infinity;
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) setYear(currentYear);
        setOpen(next);
      }}
    >
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          data-empty={!value}
          className={cn(
            "justify-start px-3 font-normal tabular data-[empty=true]:text-muted-foreground",
            className,
          )}
          {...aria}
        >
          <CalendarIcon className="text-muted-foreground" aria-hidden />
          {value ? monthButtonLabel(value) : placeholder}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-3" align="start">
        <div className="mb-2 flex items-center justify-between">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Tahun sebelumnya"
            onClick={() => setYear(year - 1)}
          >
            <ChevronLeft />
          </Button>
          <span className="text-sm font-medium tabular">{year}</span>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Tahun berikutnya"
            disabled={year >= maxYear}
            onClick={() => setYear(year + 1)}
          >
            <ChevronRight />
          </Button>
        </div>
        <div className="grid grid-cols-3 gap-1">
          {MONTHS_SHORT.map((label, index) => {
            const next = `${year}-${String(index + 1).padStart(2, "0")}`;
            const active = next === value;
            return (
              <Button
                key={label}
                type="button"
                size="sm"
                variant={active ? "default" : "ghost"}
                disabled={!!max && next > max}
                aria-pressed={active}
                onClick={() => {
                  onChange(next);
                  setOpen(false);
                }}
              >
                {label}
              </Button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
