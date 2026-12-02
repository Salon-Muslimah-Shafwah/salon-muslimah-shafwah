import { useState } from "react";
import { CalendarRange } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { PRESETS, type Preset, type Range } from "./period";

const segment =
  "inline-flex h-11 flex-1 shrink-0 items-center justify-center gap-1.5 rounded-[4px] px-2 sm:flex-none sm:px-3 md:h-10 text-sm font-medium whitespace-nowrap transition-colors duration-150";
const segmentState = (selected: boolean) =>
  selected
    ? "bg-primary-soft text-primary"
    : "text-muted-foreground hover:bg-muted/60 hover:text-foreground";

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
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(range);
  const invalid = !draft.from || !draft.to || draft.from > draft.to;

  return (
    <div
      role="group"
      aria-label="Periode"
      className="flex max-w-full overflow-x-auto rounded-md border border-input bg-card p-0.5 scrollbar-none md:inline-flex"
    >
      {PRESETS.filter((p) => p.id !== "custom").map((p) => (
        <button
          key={p.id}
          type="button"
          aria-pressed={preset === p.id}
          onClick={() => onPreset(p.id as Exclude<Preset, "custom">)}
          className={cn(segment, segmentState(preset === p.id))}
        >
          {/* Di HP label dipendekkan ("Minggu ini" → "Minggu") supaya kelima pilihan muat. */}
          <span className="sm:hidden">
            {p.id === "today" ? p.label : p.label.replace(/ ini$/, "")}
          </span>
          <span className="hidden sm:inline">{p.label}</span>
        </button>
      ))}
      <Popover
        open={open}
        onOpenChange={(next) => {
          if (next) setDraft(range);
          setOpen(next);
        }}
      >
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-pressed={preset === "custom"}
            className={cn(segment, segmentState(preset === "custom"))}
          >
            <CalendarRange className="size-4" aria-hidden />
            Custom
          </button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-72">
          <form
            className="space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              if (invalid) return;
              onCustom(draft);
              setOpen(false);
            }}
          >
            <p className="text-sm font-medium">Pilih rentang tanggal</p>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label htmlFor="periode-dari">Dari</Label>
                <Input
                  id="periode-dari"
                  type="date"
                  value={draft.from}
                  max={today}
                  onChange={(event) => setDraft({ ...draft, from: event.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="periode-sampai">Sampai</Label>
                <Input
                  id="periode-sampai"
                  type="date"
                  value={draft.to}
                  max={today}
                  onChange={(event) => setDraft({ ...draft, to: event.target.value })}
                />
              </div>
            </div>
            {invalid && draft.from && draft.to && (
              <p className="text-xs text-danger">Tanggal awal harus sebelum tanggal akhir.</p>
            )}
            <Button type="submit" className="w-full" disabled={invalid}>
              Terapkan
            </Button>
          </form>
        </PopoverContent>
      </Popover>
    </div>
  );
}
