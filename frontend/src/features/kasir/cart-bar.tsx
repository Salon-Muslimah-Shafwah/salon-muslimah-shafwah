import { Button } from "@/components/ui/button";
import { formatRupiah } from "@/lib/format";

/** Bar menempel di bawah (tablet portrait & HP) untuk membuka pesanan. */
export function CartBar({
  count,
  total,
  onOpen,
}: {
  count: number;
  total: number;
  onOpen: () => void;
}) {
  if (!count) return null;
  return (
    <div className="sticky bottom-0 z-20 mt-auto border-t bg-card/95 px-4 py-3 backdrop-blur md:px-6 lg:hidden">
      <div className="flex items-center gap-3">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground tabular">{count} item</p>
          <p className="text-lg font-bold tabular">{formatRupiah(total)}</p>
        </div>
        <Button size="pos" className="ml-auto min-w-40" onClick={onOpen}>
          Lihat Pesanan
        </Button>
      </div>
    </div>
  );
}
