import { Printer } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DashboardCard } from "@/features/dashboard/dashboard-card";
import { formatRupiah } from "@/lib/format";
import type { CommissionCategory, CommissionStylist } from "@/types/api";
import { categoryName, categoryTarif } from "./commission";

/** Rincian komisi satu stylist per kategori menu. */
export function StylistBreakdown({
  stylist,
  rows,
  onSlip,
  className,
}: {
  stylist: CommissionStylist;
  rows: CommissionCategory[];
  onSlip: () => void;
  className?: string;
}) {
  return (
    <DashboardCard
      title={`Rincian ${stylist.nama}`}
      description="Per kategori · tarif mengikuti tiap menu"
      className={className}
      action={
        <Button variant="outline" onClick={onSlip}>
          <Printer data-icon="inline-start" />
          Cetak slip
        </Button>
      }
    >
      <table className="w-full text-sm">
        <thead className="text-left text-xs text-muted-foreground">
          <tr className="border-b">
            <th className="pr-3 pb-2 font-medium">Kategori</th>
            <th className="hidden px-3 pb-2 text-right font-medium sm:table-cell">Item</th>
            <th className="px-3 pb-2 text-right font-medium">Omzet</th>
            <th className="pb-2 pl-3 text-right font-medium">Komisi</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((row) => (
            <tr key={`${row.kategori}-${row.review}`}>
              <td className="py-2.5 pr-3">
                {row.review ? (
                  <Badge variant="warning">{categoryName(row)}</Badge>
                ) : (
                  <span className="block leading-snug" title={row.kategori}>
                    {categoryName(row)}
                  </span>
                )}
                <span className="block text-xs text-muted-foreground">
                  {categoryTarif(row)}
                  <span className="sm:hidden"> · {row.item} item</span>
                </span>
              </td>
              <td className="hidden px-3 py-2.5 text-right tabular sm:table-cell">{row.item}</td>
              <td className="px-3 py-2.5 text-right tabular">{formatRupiah(row.omzet)}</td>
              <td className="py-2.5 pl-3 text-right font-semibold tabular">
                {formatRupiah(row.komisi)}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot className="border-t font-semibold">
          <tr>
            <td className="pt-3 pr-3">Total</td>
            <td className="hidden px-3 pt-3 text-right tabular sm:table-cell">{stylist.item}</td>
            <td className="px-3 pt-3 text-right tabular">{formatRupiah(stylist.omzet)}</td>
            <td className="pt-3 pl-3 text-right tabular text-primary">
              {formatRupiah(stylist.komisi)}
            </td>
          </tr>
        </tfoot>
      </table>
    </DashboardCard>
  );
}
