import { Printer } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DashboardCard } from "@/features/dashboard/dashboard-card";
import { formatRupiah } from "@/lib/format";
import type { CommissionCategory, CommissionStylist } from "@/types/api";
import { categoryName, categoryTarif } from "./commission";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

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
      <Table className="w-full text-sm [&_td]:px-1.5 [&_th]:px-1.5 [&_tr>*:first-child]:pl-0 [&_tr>*:last-child]:pr-0">
        <TableHeader className="text-left text-xs text-muted-foreground">
          <TableRow className="border-b">
            <TableHead className="pr-3 pb-2 font-medium">Kategori</TableHead>
            <TableHead className="hidden px-3 pb-2 text-right font-medium sm:table-cell">
              Item
            </TableHead>
            <TableHead className="px-3 pb-2 text-right font-medium">Omzet</TableHead>
            <TableHead className="pb-2 pl-3 text-right font-medium">Komisi</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={`${row.kategori}-${row.review}`}>
              <TableCell className="py-2.5 pr-3">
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
              </TableCell>
              <TableCell className="hidden px-3 py-2.5 text-right tabular sm:table-cell">
                {row.item}
              </TableCell>
              <TableCell className="px-3 py-2.5 text-right tabular">
                {formatRupiah(row.omzet)}
              </TableCell>
              <TableCell className="py-2.5 pl-3 text-right font-semibold tabular">
                {formatRupiah(row.komisi)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
        <TableFooter className="border-t font-semibold">
          <TableRow>
            <TableCell className="pt-3 pr-3">Total</TableCell>
            <TableCell className="hidden px-3 pt-3 text-right tabular sm:table-cell">
              {stylist.item}
            </TableCell>
            <TableCell className="px-3 pt-3 text-right tabular">
              {formatRupiah(stylist.omzet)}
            </TableCell>
            <TableCell className="pt-3 pl-3 text-right tabular text-primary">
              {formatRupiah(stylist.komisi)}
            </TableCell>
          </TableRow>
        </TableFooter>
      </Table>
    </DashboardCard>
  );
}
