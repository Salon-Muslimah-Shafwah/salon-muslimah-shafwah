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
    <div className="sticky bottom-0 z-20 mt-auto bg-primary px-4 py-3 text-primary-foreground md:px-6 lg:hidden">
      <div className="flex items-center gap-3">
        <div className="min-w-0">
          <p className="text-xs text-on-primary tabular">{count} item</p>
          <p className="font-heading text-2xl leading-tight font-bold tabular">
            {formatRupiah(total)}
          </p>
        </div>
        <Button
          size="pos"
          className="ml-auto min-w-40 bg-card text-primary hover:bg-primary-soft"
          onClick={onOpen}
        >
          Lihat Pesanan
        </Button>
      </div>
    </div>
  );
}
