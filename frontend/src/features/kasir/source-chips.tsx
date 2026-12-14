import { segmentedGroup, segmentedItem } from "@/components/ui/segmented";
import { cn } from "@/lib/utils";
import { visitSources, type VisitSource } from "./cart";

/** Pendek supaya keempatnya terlihat sekaligus di kartu pesanan; nama lengkapnya di `title`. */
const labels: Record<VisitSource, string> = {
  "Walk-in": "Walk-in",
  "Reservasi WhatsApp": "WhatsApp",
  "Reservasi Google Maps": "Maps",
  "Formulir Web": "Web",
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
      className={cn(segmentedGroup, "w-full", className)}
    >
      {visitSources.map((source) => {
        const selected = source === value;
        return (
          <button
            key={source}
            type="button"
            aria-pressed={selected}
            aria-label={source}
            title={source}
            onClick={() => onChange(source)}
            className={segmentedItem(selected, "flex-1 px-2 text-xs lg:px-2")}
          >
            {labels[source]}
          </button>
        );
      })}
    </div>
  );
}
