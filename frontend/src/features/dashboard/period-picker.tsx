import { useState } from "react";
import { CalendarRange } from "lucide-react";
import { id as localeId } from "react-day-picker/locale";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useIsMobile } from "@/hooks/use-mobile";
import { dayButtonLabel, parseDay, toDay } from "@/lib/date-value";
import { PRESETS, type Preset, type Range } from "./period";

/** Di HP tiap pilihan melebar rata supaya kelima pilihan muat. */
const item = "flex-1 px-1.5 sm:flex-none sm:px-3";

export function PeriodPicker({
  preset,
  range,
  today,
  onPreset,
  onCustom,
}: {
  preset: Preset;
  range: Range;
  today: string;
  onPreset: (preset: Exclude<Preset, "custom">) => void;
  onCustom: (range: Range) => void;
}) {
  const mobile = useIsMobile();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(range);
  const invalid = !draft.from || !draft.to || draft.from > draft.to;
  const latest = parseDay(today);
  // Di laptop dua bulan tampil berdampingan: akhiri dengan bulan tanggal akhir, bukan bulan depan.
  const end = parseDay(draft.to) ?? latest ?? new Date();
  const firstMonth = new Date(end.getFullYear(), end.getMonth() - (mobile ? 0 : 1), 1);

  return (
    <ToggleGroup
      type="single"
      variant="outline"
      aria-label="Periode"
      className="w-full md:w-fit"
      value={preset}
      onValueChange={(value) => {
        const next = PRESETS.find((p) => p.id === value && p.id !== "custom");
        if (next) onPreset(next.id as Exclude<Preset, "custom">);
      }}
    >
      {PRESETS.filter((p) => p.id !== "custom").map((p) => (
        <ToggleGroupItem key={p.id} value={p.id} className={item}>
          {/* Di HP label dipendekkan ("Minggu ini" → "Minggu") supaya kelima pilihan muat. */}
          <span className="sm:hidden">
            {p.id === "today" ? p.label : p.label.replace(/ ini$/, "")}
          </span>
          <span className="hidden sm:inline">{p.label}</span>
        </ToggleGroupItem>
      ))}
      <Popover
        open={open}
        onOpenChange={(next) => {
          if (next) setDraft(range);
          setOpen(next);
        }}
      >
        {/* Anchor, bukan Trigger: data-state Trigger akan menimpa status aktif ToggleGroupItem. */}
        <PopoverAnchor asChild>
          <ToggleGroupItem
            value="custom"
            className={item}
            aria-haspopup="dialog"
            aria-expanded={open}
            onClick={() => {
              setDraft(range);
              setOpen(true);
            }}
          >
            <CalendarRange aria-hidden />
            Custom
          </ToggleGroupItem>
        </PopoverAnchor>
        <PopoverContent align="end" className="w-auto p-0">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (invalid) return;
              onCustom(draft);
              setOpen(false);
            }}
          >
            <div className="border-b px-4 py-3">
              <p className="text-sm font-medium">Pilih rentang tanggal</p>
              <p className="text-sm text-muted-foreground tabular">
                {draft.from ? dayButtonLabel(draft.from) : "Dari"} –{" "}
                {draft.to ? dayButtonLabel(draft.to) : "Sampai"}
              </p>
            </div>
            <Calendar
              mode="range"
              locale={localeId}
              numberOfMonths={mobile ? 1 : 2}
              defaultMonth={firstMonth}
              disabled={latest ? { after: latest } : undefined}
              selected={{ from: parseDay(draft.from), to: parseDay(draft.to) }}
              onSelect={(next) =>
                setDraft({
                  from: next?.from ? toDay(next.from) : "",
                  to: next?.to ? toDay(next.to) : "",
                })
              }
            />
            <div className="space-y-2 border-t p-3">
              {invalid && draft.from && draft.to && (
                <p className="text-xs text-danger">Tanggal awal harus sebelum tanggal akhir.</p>
              )}
              <Button type="submit" className="w-full" disabled={invalid}>
                Terapkan
              </Button>
            </div>
          </form>
        </PopoverContent>
      </Popover>
    </ToggleGroup>
  );
}
