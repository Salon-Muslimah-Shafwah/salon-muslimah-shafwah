import { cn } from "@/lib/utils";
import { visitSources, type VisitSource } from "./cart";

const labels: Record<VisitSource, string> = {
  "Walk-in": "Walk-in",
  "Reservasi WhatsApp": "Reservasi WA",
  "Reservasi Google Maps": "Google Maps",
  "Formulir Web": "Formulir Web",
};

/** Sumber kunjungan (disimpan ke catatan transaksi saat pembayaran). */
export function SourceChips({
  value,
  onChange,
  className,
}: {
  value: VisitSource;
  onChange: (value: VisitSource) => void;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label="Sumber kunjungan"
      className={cn("flex items-center gap-3 overflow-x-auto scrollbar-none", className)}
    >
      <span className="shrink-0 text-sm text-muted-foreground">Sumber</span>
      <span className="flex shrink-0 rounded-md border border-input bg-card p-0.5">
        {visitSources.map((source) => {
          const selected = source === value;
          return (
            <button
              key={source}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(source)}
              className={cn(
                "h-10 shrink-0 rounded-[4px] px-3 text-sm font-medium whitespace-nowrap transition-colors duration-150",
                selected
                  ? "bg-primary-soft text-primary"
                  : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
              )}
            >
              {labels[source]}
            </button>
          );
        })}
      </span>
    </div>
  );
}
