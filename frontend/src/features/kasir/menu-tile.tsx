import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { priceLabel, priceTag, type MenuItem } from "./pricing";

export function MenuTile({
  item,
  color,
  count,
  onSelect,
}: {
  item: MenuItem;
  color: string;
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
        "relative flex min-h-20 flex-col justify-between gap-2 overflow-hidden rounded-xl border bg-card p-3 pl-3.5 text-left shadow-xs transition hover:border-primary/40 hover:shadow-sm active:scale-[0.98]",
        count > 0 && "border-primary ring-1 ring-primary",
      )}
    >
      <span
        aria-hidden
        className="absolute top-3 bottom-3 left-0 w-1 rounded-r-full"
        style={{ background: color }}
      />
      <span className="line-clamp-2 pr-8 text-sm leading-snug font-medium">{item.title}</span>
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="text-[13px] font-semibold whitespace-nowrap text-primary tabular xl:text-sm">
          {price}
        </span>
        {tag && (
          <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
            {tag}
          </span>
        )}
      </span>
      {count > 0 && (
        <span className="absolute top-2 right-2 flex h-6 items-center gap-0.5 rounded-full bg-primary px-2 text-xs font-semibold text-primary-foreground">
          <Check className="size-3" aria-hidden />
          {count}
        </span>
      )}
    </button>
  );
}
