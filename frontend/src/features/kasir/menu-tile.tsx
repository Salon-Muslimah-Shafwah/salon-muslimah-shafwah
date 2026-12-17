import { Check, CirclePlus, SlidersHorizontal } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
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
    <Card
      className={cn(
        "relative gap-0 py-0 shadow-xs transition-[border-color,box-shadow,background-color,transform] duration-150 ease-out hover:border-primary/50 hover:shadow-sm has-[button:active]:scale-[0.98] has-[button:active]:duration-75 has-[button:focus-visible]:ring-[3px] has-[button:focus-visible]:ring-ring/50",
        count > 0 && "border-primary bg-accent/60 hover:border-primary",
      )}
    >
      {/* Seluruh kartu bisa ditekan: tombol menutupi kartu, isinya hanya tampilan. */}
      <button
        type="button"
        onClick={() => onSelect(item)}
        aria-haspopup={asksPrice ? "dialog" : undefined}
        aria-label={`${item.title}, ${price}${count ? `, ${count} di pesanan` : ""}`}
        className="absolute inset-0 z-10 rounded-xl outline-none"
      />
      <CardHeader className="gap-0.5 px-2.5 pt-3 @min-[12.75rem]:px-3.5" aria-hidden>
        <CardTitle className="text-[15px] leading-snug">{splitTitle(item.title).name}</CardTitle>
        {note && <CardDescription className="text-xs text-pretty">{note}</CardDescription>}
      </CardHeader>
      {/* Ikon selalu tampil. Harga yang sangat panjang turun baris setelah tanda "–". */}
      <CardFooter
        aria-hidden
        className={cn(
          "mx-2.5 mt-auto mb-3 justify-between gap-1.5 border-t border-border/60 px-0 pt-2.5 @min-[12.75rem]:mx-3.5 [.border-t]:pt-2.5",
          count > 0 && "border-border",
        )}
      >
        <span className="min-w-0 text-[0.78rem] leading-tight font-semibold text-primary tabular @min-[10.75rem]:text-sm @min-[10.75rem]:leading-tight @min-[12.75rem]:text-base @min-[12.75rem]:leading-tight">
          {price}
        </span>
        <Icon className="size-3.5 shrink-0 text-primary @min-[12.75rem]:size-4" />
      </CardFooter>
      {/* Di sudut kartu, bukan di baris nama: nama tidak turun baris saat menu dipilih. */}
      {count > 0 && (
        <Badge className="absolute -top-2 -right-1.5 z-20 h-5 min-w-5 gap-0.5 rounded-full px-1.5 tabular">
          <Check className="size-3" aria-hidden />
          {count}
        </Badge>
      )}
    </Card>
  );
}
