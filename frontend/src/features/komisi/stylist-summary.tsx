import { ChevronRight, Printer } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/user-avatar";
import { formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { PayStatusBadge } from "@/features/gaji/salary";
import type { CommissionStylist, Id } from "@/types/api";
import type { CommissionTotals } from "./commission";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card } from "@/components/ui/card";

function ReviewBadge({ count }: { count: number }) {
  if (!count) return <span className="text-muted-foreground">—</span>;
  return <Badge variant="warning">Perlu review ({count})</Badge>;
}

function StatusCell({ review, pay }: { review: number; pay?: PayStatusBadge }) {
  if (!pay) return <ReviewBadge count={review} />;
  return (
    <span className="flex flex-wrap gap-1.5">
      {review > 0 && <ReviewBadge count={review} />}
      <Badge variant={pay.variant}>{pay.label}</Badge>
    </span>
  );
}

/** Kartu tabel ringkasan komisi semua stylist; baris dipilih untuk membuka rincian. */
export function StylistSummary({
  stylists,
  totals,
  selectedId,
  onSelect,
  onSlip,
  payStatus,
}: {
  stylists: CommissionStylist[];
  totals: CommissionTotals;
  selectedId: Id | null;
  onSelect: (id: Id) => void;
  onSlip: (id: Id) => void;
  /** Status gaji per stylist bila periode tepat satu bulan (dari halaman Penggajian). */
  payStatus?: Map<Id, PayStatusBadge>;
}) {
  return (
    <Card
      role="region"
      aria-labelledby="komisi-summary-title"
      className="py-0 gap-0 flex min-w-0 flex-col shadow-xs"
    >
      <div className="border-b px-4 py-3.5 md:px-5">
        <h3 id="komisi-summary-title" className="text-base leading-snug font-semibold">
          Ringkasan komisi
        </h3>
        <p className="text-xs text-muted-foreground">
          Pilih stylist untuk melihat rincian kategori dan transaksinya
        </p>
      </div>

      <div className="hidden md:block">
        <Table className="w-full text-sm [&_td]:whitespace-normal [&_th]:whitespace-normal">
          <TableHeader className="border-b text-left text-muted-foreground">
            <TableRow>
              <TableHead className="px-4 py-3 font-medium md:pl-5">Stylist</TableHead>
              <TableHead className="px-4 py-3 text-right font-medium">Item</TableHead>
              <TableHead className="px-4 py-3 text-right font-medium">Omzet dikerjakan</TableHead>
              <TableHead className="px-4 py-3 text-right font-medium">Komisi</TableHead>
              <TableHead className="px-4 py-3 font-medium">Status</TableHead>
              <TableHead className="px-4 py-3 text-right font-medium md:pr-5">
                <span className="sr-only">Aksi</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {stylists.map((stylist) => {
              const selected = stylist.id === selectedId;
              return (
                <TableRow
                  key={stylist.id}
                  className={cn(
                    "group cursor-pointer transition-colors duration-150",
                    selected ? "bg-muted/60" : "hover:bg-muted/50",
                  )}
                  onClick={() => onSelect(stylist.id)}
                >
                  <TableCell className="px-4 py-2.5 md:pl-5">
                    <button
                      type="button"
                      aria-pressed={selected}
                      className="flex min-h-10 items-center gap-3 rounded-md text-left font-semibold underline-offset-4 decoration-foreground/30 outline-none group-hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                      onClick={(event) => {
                        event.stopPropagation();
                        onSelect(stylist.id);
                      }}
                    >
                      <UserAvatar name={stylist.nama} size="sm" />
                      {stylist.nama}
                    </button>
                  </TableCell>
                  <TableCell className="px-4 py-2.5 text-right tabular">{stylist.item}</TableCell>
                  <TableCell className="px-4 py-2.5 text-right tabular">
                    {formatRupiah(stylist.omzet)}
                  </TableCell>
                  <TableCell className="px-4 py-2.5 text-right font-semibold tabular">
                    {formatRupiah(stylist.komisi)}
                  </TableCell>
                  <TableCell className="px-4 py-2.5">
                    <StatusCell review={stylist.perluReview} pay={payStatus?.get(stylist.id)} />
                  </TableCell>
                  <TableCell className="px-4 py-1.5 text-right md:pr-3">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Cetak slip komisi ${stylist.nama}`}
                      title="Cetak slip komisi"
                      onClick={(event) => {
                        event.stopPropagation();
                        onSlip(stylist.id);
                      }}
                    >
                      <Printer />
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
          <TableFooter className="border-t bg-muted/40 font-semibold">
            <TableRow>
              <TableCell className="px-4 py-3 md:pl-5">Total {stylists.length} stylist</TableCell>
              <TableCell className="px-4 py-3 text-right tabular">{totals.item}</TableCell>
              <TableCell className="px-4 py-3 text-right tabular">
                {formatRupiah(totals.omzet)}
              </TableCell>
              <TableCell className="px-4 py-3 text-right tabular">
                {formatRupiah(totals.komisi)}
              </TableCell>
              <TableCell className="px-4 py-3" colSpan={2}>
                <ReviewBadge count={totals.perluReview} />
              </TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </div>

      <ul className="divide-y md:hidden">
        {stylists.map((stylist) => {
          const selected = stylist.id === selectedId;
          return (
            <li key={stylist.id}>
              <button
                type="button"
                aria-pressed={selected}
                onClick={() => onSelect(stylist.id)}
                className={cn(
                  "flex w-full items-center gap-3 px-4 py-3 text-left transition-colors active:bg-muted",
                  selected && "bg-muted/60",
                )}
              >
                <UserAvatar name={stylist.nama} />
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="truncate font-semibold">{stylist.nama}</span>
                    {stylist.perluReview > 0 && <ReviewBadge count={stylist.perluReview} />}
                    {payStatus?.get(stylist.id) && (
                      <Badge variant={payStatus.get(stylist.id)!.variant}>
                        {payStatus.get(stylist.id)!.label}
                      </Badge>
                    )}
                  </span>
                  <span className="mt-1 block text-xs text-muted-foreground tabular">
                    {stylist.item} item · {formatRupiah(stylist.omzet)}
                  </span>
                </span>
                <span className="shrink-0 font-semibold tabular">
                  {formatRupiah(stylist.komisi)}
                </span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              </button>
            </li>
          );
        })}
        <li className="flex items-center justify-between gap-3 bg-muted/40 px-4 py-3 font-semibold">
          <span>Total {stylists.length} stylist</span>
          <span className="tabular">{formatRupiah(totals.komisi)}</span>
        </li>
      </ul>
    </Card>
  );
}
