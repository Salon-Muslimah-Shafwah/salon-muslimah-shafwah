import { formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { MenuItem } from "./pricing";

/**
 * Tombol pilihan harga untuk menu bertipe Pilihan (Option). Label varian
 * (mis. Pendek/Panjang) belum ada di data, jadi yang ditampilkan nominalnya.
 */
export function PriceOptions({
  item,
  value,
  onChange,
  size = "sm",
}: {
  item: MenuItem;
  value: number | null;
  onChange: (price: number) => void;
  size?: "sm" | "lg";
}) {
  return (
    <div role="group" aria-label={`Pilihan harga ${item.title}`} className="flex flex-wrap gap-2">
      {item.prices.map((price) => {
        const selected = price === value;
        return (
          <button
            key={price}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(price)}
            className={cn(
              "rounded-md border font-medium tabular transition-colors duration-150",
              size === "lg" ? "h-12 min-w-28 px-4" : "h-9 px-3 text-sm",
              selected
                ? "border-primary bg-primary-soft text-primary"
                : "bg-card hover:border-foreground/30",
            )}
          >
            {formatRupiah(price)}
          </button>
        );
      })}
    </div>
  );
}
