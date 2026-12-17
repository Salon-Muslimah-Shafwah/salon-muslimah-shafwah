import { cn } from "@/lib/utils";
import { visitSources, type VisitSource } from "./cart";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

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
    <ToggleGroup
      type="single"
      variant="outline"
      aria-label="Sumber kunjungan"
      className={cn("w-full", className)}
      value={value}
      onValueChange={(next) => {
        const source = visitSources.find((item) => item === next);
        if (source) onChange(source);
      }}
    >
      {visitSources.map((source) => (
        <ToggleGroupItem
          key={source}
          value={source}
          aria-label={source}
          title={source}
          className="flex-1 px-2 text-xs"
        >
          {labels[source]}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
