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
      className={cn("flex items-center gap-2 overflow-x-auto scrollbar-none", className)}
    >
      <span className="shrink-0 text-sm text-muted-foreground">Sumber:</span>
      {visitSources.map((source) => {
        const selected = source === value;
        return (
          <button
            key={source}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(source)}
            className={cn(
              "h-9 shrink-0 rounded-full border px-3.5 text-sm font-medium whitespace-nowrap transition-colors",
              selected
                ? "border-primary/30 bg-primary-soft text-primary"
                : "bg-card text-foreground hover:border-primary/40",
            )}
          >
            {labels[source]}
          </button>
        );
      })}
    </div>
  );
}
