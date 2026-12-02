import { useState } from "react";
import { CalendarRange } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { PRESETS, type Preset, type Range } from "./period";

const chip =
  "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md px-3 text-sm font-medium whitespace-nowrap transition-colors";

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
      className="-mx-4 flex gap-1 overflow-x-auto px-4 scrollbar-none md:mx-0 md:inline-flex md:rounded-lg md:border md:bg-card md:p-1 md:px-1"
    >
      {PRESETS.filter((p) => p.id !== "custom").map((p) => (
        <button
          key={p.id}
          type="button"
          aria-pressed={preset === p.id}
          onClick={() => onPreset(p.id as Exclude<Preset, "custom">)}
          className={cn(
            chip,
            "border md:border-0",
            preset === p.id
              ? "border-primary bg-primary text-primary-foreground"
              : "bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
          )}
        >
          {p.label}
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
            className={cn(
              chip,
              "border md:border-0",
              preset === "custom"
                ? "border-primary bg-primary text-primary-foreground"
                : "bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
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
