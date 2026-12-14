import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { priceLabel, priceTag, type MenuItem } from "./pricing";

export function MenuTile({
  item,
  count,
  onSelect,
}: {
  item: MenuItem;
  count: number;
  onSelect: (item: MenuItem) => void;
}) {
  const tag = priceTag(item);
  const price = priceLabel(item);
  return (
    <button
      type="button"
      onClick={() => onSelect(item)}
      aria-label={`${item.title}, ${price}${count ? `, ${count} di pesanan` : ""}`}
      className={cn(
        "relative flex min-h-20 flex-col justify-between gap-2 rounded-xl border bg-card p-3 text-left sm:p-3.5 shadow-card transition-[border-color,box-shadow,background-color,transform] duration-150 ease-out hover:border-primary/50 hover:shadow-card-hover active:scale-[0.98] active:duration-75",
        count > 0 && "border-primary bg-primary-soft ring-1 ring-primary hover:border-primary",
      )}
    >
      <span className="line-clamp-2 pr-8 text-[15px] leading-snug font-medium">{item.title}</span>
      <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <span className="font-heading text-sm font-bold whitespace-nowrap sm:text-base text-primary tabular">
          {price}
        </span>
        {tag && <span className="text-xs text-muted-foreground">{tag}</span>}
      </span>
      {count > 0 && (
        <span className="absolute top-2 right-2 flex h-6 min-w-6 items-center justify-center gap-0.5 rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground tabular">
          <Check className="size-3.5" aria-hidden />
          {count}
        </span>
      )}
    </button>
  );
}
