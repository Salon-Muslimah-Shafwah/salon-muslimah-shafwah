import { formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";
import { priceOptionLabel, type MenuItem } from "./pricing";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

/**
 * Tombol pilihan harga untuk menu bertipe Pilihan (Option): nama pilihan (mis. ukuran rambut
 * S/M/L/XL) bila diisi di Menu & Harga, lalu nominalnya.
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
    <ToggleGroup
      type="single"
      variant="outline"
      spacing={2}
      aria-label={`Pilihan harga ${item.title}`}
      className="flex-wrap"
      value={value === null ? "" : String(value)}
      onValueChange={(next) => next && onChange(Number(next))}
    >
      {item.prices.map((price) => {
        const label = priceOptionLabel(item, price);
        return (
          <ToggleGroupItem
            key={price}
            value={String(price)}
            className={cn(
              "tabular data-[state=on]:border-primary",
              size === "lg" ? "h-12 min-w-28 px-4 md:h-12" : "h-9 px-3 md:h-9",
            )}
          >
            {label && <span className="font-semibold">{label}</span>}
            {formatRupiah(price)}
          </ToggleGroupItem>
        );
      })}
    </ToggleGroup>
  );
}
