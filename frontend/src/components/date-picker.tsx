import { useState, type ReactNode } from "react";
import { CalendarIcon } from "lucide-react";
import { id as localeId } from "react-day-picker/locale";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { dayButtonLabel, parseDay, toDay } from "@/lib/date-value";
import { cn } from "@/lib/utils";

/**
 * Date Picker shadcn (Popover + Calendar). Nilai tetap string YYYY-MM-DD seperti input date
 * bawaan, jadi pemanggil tidak berubah. `children` = tombol pemicu sendiri (mis. ikon saja).
 */
export function DatePicker({
  id,
  value,
  onChange,
  min,
  max,
  disabled,
  placeholder = "Pilih tanggal",
  yearDropdown = false,
  align = "start",
  className,
  children,
  ...aria
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
  disabled?: boolean;
  placeholder?: string;
  /** Dropdown bulan & tahun, untuk tanggal lahir. */
  yearDropdown?: boolean;
  align?: "start" | "center" | "end";
  className?: string;
  children?: ReactNode;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
  "aria-label"?: string;
}) {
  const [open, setOpen] = useState(false);
  const selected = parseDay(value);
  const from = parseDay(min);
  const to = parseDay(max);
  const matchers = [from && { before: from }, to && { after: to }].filter(Boolean) as (
    { before: Date } | { after: Date }
  )[];
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild disabled={disabled}>
        {children ?? (
          <Button
            id={id}
            type="button"
            variant="outline"
            disabled={disabled}
            data-empty={!selected}
            className={cn(
              "w-full justify-start px-3 font-normal tabular data-[empty=true]:text-muted-foreground",
              className,
            )}
            {...aria}
          >
            <CalendarIcon className="text-muted-foreground" aria-hidden />
            {selected ? dayButtonLabel(value) : placeholder}
          </Button>
        )}
      </PopoverTrigger>
      <PopoverContent className="w-auto overflow-hidden p-0" align={align}>
        <Calendar
          mode="single"
          locale={localeId}
          selected={selected}
          defaultMonth={selected ?? to}
          disabled={matchers}
          captionLayout={yearDropdown ? "dropdown" : "label"}
          startMonth={yearDropdown ? new Date(1940, 0) : from}
          endMonth={yearDropdown ? (to ?? new Date()) : undefined}
          onSelect={(date) => {
            if (!date) return;
            onChange(toDay(date));
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
