import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { shortDayLabel } from "@/features/reservasi/appointment";
import { formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ClosingDay } from "@/types/api";
import { signedRupiah, STATUS_BADGE, STATUS_LABEL } from "./closing";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card } from "@/components/ui/card";

type Day = ClosingDay["history"][number];

function StatusBadge({ day }: { day: Day }) {
  if (day.closing)
    return (
      <Badge variant={STATUS_BADGE[day.closing.status]}>{STATUS_LABEL[day.closing.status]}</Badge>
    );
  if (day.transactionCount) return <Badge variant="warning">Belum ditutup</Badge>;
  return <span className="text-xs text-muted-foreground">Tidak ada transaksi</span>;
}

/** Riwayat tujuh hari: tabel di tablet/laptop, kartu di HP. Hari yang belum ditutup bisa dibuka. */
export function ClosingHistory({
  data,
  onOpen,
}: {
  data: ClosingDay;
  onOpen: (date: string) => void;
}) {
  const openable = (day: Day) =>
    !day.closing && day.date >= data.firstDate && day.date !== data.date;
  return (
    <Card role="region" aria-labelledby="tk-history" className="py-0 gap-0 shadow-xs">
      <div className="border-b px-4 py-3 md:px-5">
        <h2 id="tk-history" className="font-semibold">
          Riwayat 7 Hari
        </h2>
        <p className="text-sm text-muted-foreground">
          Kas seharusnya, uang fisik dan selisih setiap tutup kasir.
        </p>
      </div>

      <div className="hidden overflow-x-auto md:block">
        <Table className="w-full text-sm [&_td]:whitespace-normal [&_th]:whitespace-normal">
          <TableHeader className="text-left text-xs text-muted-foreground">
            <TableRow className="border-b">
              <TableHead scope="col" className="px-5 py-2.5 font-medium">
                Tanggal
              </TableHead>
              <TableHead scope="col" className="px-3 py-2.5 text-right font-medium">
                Transaksi
              </TableHead>
              <TableHead scope="col" className="px-3 py-2.5 text-right font-medium">
                Kas seharusnya
              </TableHead>
              <TableHead scope="col" className="px-3 py-2.5 text-right font-medium">
                Uang fisik
              </TableHead>
              <TableHead scope="col" className="px-3 py-2.5 text-right font-medium">
                Selisih
              </TableHead>
              <TableHead scope="col" className="px-3 py-2.5 font-medium">
                Status
              </TableHead>
              <TableHead scope="col" className="px-5 py-2.5 font-medium">
                Catatan
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.history.map((day) => (
              <TableRow
                key={day.date}
                className={cn("border-b last:border-0", day.date === data.date && "bg-muted/60")}
              >
                <TableHead
                  scope="row"
                  className="px-5 py-3 text-left font-medium whitespace-nowrap"
                >
                  {shortDayLabel(day.date)}
                </TableHead>
                <TableCell className="px-3 py-3 text-right tabular">
                  {day.transactionCount}
                </TableCell>
                <TableCell className="px-3 py-3 text-right tabular">
                  {day.closing ? formatRupiah(day.closing.expectedCash) : "–"}
                </TableCell>
                <TableCell className="px-3 py-3 text-right tabular">
                  {day.closing ? formatRupiah(day.closing.actualCash) : "–"}
                </TableCell>
                <TableCell
                  className={cn(
                    "px-3 py-3 text-right font-medium whitespace-nowrap tabular",
                    day.closing?.status === "DEFICIT" && "text-danger",
                    day.closing?.status === "SURPLUS" && "text-info",
                  )}
                >
                  {day.closing ? signedRupiah(day.closing.difference) : "–"}
                </TableCell>
                <TableCell className="px-3 py-3">
                  <StatusBadge day={day} />
                </TableCell>
                <TableCell className="max-w-64 px-5 py-3">
                  {openable(day) && day.transactionCount ? (
                    <Button variant="link" className="h-auto px-0" onClick={() => onOpen(day.date)}>
                      Tutup kasir tanggal ini
                    </Button>
                  ) : (
                    <span className="line-clamp-2 text-muted-foreground">
                      {day.closing?.notes ?? ""}
                    </span>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <ul className="divide-y md:hidden">
        {data.history.map((day) => (
          <li
            key={day.date}
            className={cn("space-y-1.5 px-4 py-3", day.date === data.date && "bg-muted/60")}
          >
            <div className="flex items-center justify-between gap-3">
              <span className="font-medium">{shortDayLabel(day.date)}</span>
              <StatusBadge day={day} />
            </div>
            {day.closing ? (
              <p className="flex justify-between gap-3 text-sm text-muted-foreground tabular">
                <span>
                  {formatRupiah(day.closing.actualCash)} dari{" "}
                  {formatRupiah(day.closing.expectedCash)}
                </span>
                <span
                  className={cn(
                    "font-medium text-foreground",
                    day.closing.status === "DEFICIT" && "text-danger",
                    day.closing.status === "SURPLUS" && "text-info",
                  )}
                >
                  {signedRupiah(day.closing.difference)}
                </span>
              </p>
            ) : (
              day.transactionCount > 0 && (
                <p className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
                  {day.transactionCount} transaksi · tunai {formatRupiah(day.cashSales)}
                  {openable(day) && (
                    <Button variant="link" className="h-11 px-0" onClick={() => onOpen(day.date)}>
                      Tutup
                    </Button>
                  )}
                </p>
              )
            )}
            {day.closing?.notes && (
              <p className="text-sm text-muted-foreground">“{day.closing.notes}”</p>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}
