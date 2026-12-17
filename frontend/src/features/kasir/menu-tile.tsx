import { Check, CirclePlus, SlidersHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";
import { splitTitle } from "./menu-display";
import { defaultPrice, priceLabel, type MenuItem } from "./pricing";

/**
 * Kartu menu di katalog Kasir; seluruh kartu adalah tombol. Ikon kanan bawah membedakan menu yang
 * langsung masuk pesanan (plus) dari yang harus dipilih dulu harganya (penggeser). Ukuran isi
 * mengikuti lebar kartu, jadi induknya harus `@container`.
 */
export function MenuTile({
  item,
  note,
  count,
  onSelect,
}: {
  item: MenuItem;
  note: string | null;
  count: number;
  onSelect: (item: MenuItem) => void;
}) {
  const price = priceLabel(item);
  const asksPrice = defaultPrice(item) === null;
  const Icon = asksPrice ? SlidersHorizontal : CirclePlus;
  return (
    <button
      type="button"
      onClick={() => onSelect(item)}
      aria-haspopup={asksPrice ? "dialog" : undefined}
      aria-label={`${item.title}, ${price}${count ? `, ${count} di pesanan` : ""}`}
      className={cn(
        "relative flex flex-col rounded-xl border bg-card px-2.5 pt-3 pb-3 text-left shadow-card @min-[12.75rem]:px-3.5 transition-[border-color,box-shadow,background-color,transform] duration-150 ease-out hover:border-primary/50 hover:shadow-card-hover active:scale-[0.98] active:duration-75",
        count > 0 && "border-primary bg-primary-soft/60 hover:border-primary",
      )}
    >
      <span className="text-[15px] leading-snug font-semibold">{splitTitle(item.title).name}</span>
      {note && <span className="mt-0.5 text-xs text-pretty text-muted-foreground">{note}</span>}
      <span className="mt-auto pt-2.5">
        {/* Ikon selalu tampil. Harga yang sangat panjang turun baris setelah tanda "–". */}
        <span
          className={cn(
            "flex items-center justify-between gap-1.5 border-t border-border/60 pt-2.5",
            count > 0 && "border-primary/20",
          )}
        >
          <span className="min-w-0 font-heading text-[0.78rem] leading-tight font-bold text-primary tabular @min-[10.75rem]:text-sm @min-[10.75rem]:leading-tight @min-[12.75rem]:text-base @min-[12.75rem]:leading-tight">
            {price}
          </span>
          <Icon className="size-3.5 shrink-0 text-primary @min-[12.75rem]:size-4" aria-hidden />
        </span>
      </span>
      {/* Di sudut kartu, bukan di baris nama: nama tidak turun baris saat menu dipilih. */}
      {count > 0 && (
        <span className="absolute -top-2 -right-1.5 flex h-5 min-w-5 items-center justify-center gap-0.5 rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground tabular">
          <Check className="size-3" aria-hidden />
          {count}
        </span>
      )}
    </button>
  );
}
