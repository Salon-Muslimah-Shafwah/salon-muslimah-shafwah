import { segmentedGroup, segmentedItem } from "@/components/ui/segmented";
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
      <span className={cn(segmentedGroup, "shrink-0")}>
        {visitSources.map((source) => {
          const selected = source === value;
          return (
            <button
              key={source}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(source)}
              className={segmentedItem(selected)}
            >
              {labels[source]}
            </button>
          );
        })}
      </span>
    </div>
  );
}
