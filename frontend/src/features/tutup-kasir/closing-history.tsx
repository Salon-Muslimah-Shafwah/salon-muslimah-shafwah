import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { shortDayLabel } from "@/features/reservasi/appointment";
import { formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ClosingDay } from "@/types/api";
import { signedRupiah, STATUS_BADGE, STATUS_LABEL } from "./closing";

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
    <section aria-labelledby="tk-history" className="rounded-xl border bg-card shadow-card">
      <div className="border-b px-4 py-3 md:px-5">
        <h2 id="tk-history" className="font-semibold">
          Riwayat 7 Hari
        </h2>
        <p className="text-sm text-muted-foreground">
          Kas seharusnya, uang fisik dan selisih setiap tutup kasir.
        </p>
      </div>

      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-muted-foreground">
            <tr className="border-b">
              <th scope="col" className="px-5 py-2.5 font-medium">
                Tanggal
              </th>
              <th scope="col" className="px-3 py-2.5 text-right font-medium">
                Transaksi
              </th>
              <th scope="col" className="px-3 py-2.5 text-right font-medium">
                Kas seharusnya
              </th>
              <th scope="col" className="px-3 py-2.5 text-right font-medium">
                Uang fisik
              </th>
              <th scope="col" className="px-3 py-2.5 text-right font-medium">
                Selisih
              </th>
              <th scope="col" className="px-3 py-2.5 font-medium">
                Status
              </th>
              <th scope="col" className="px-5 py-2.5 font-medium">
                Catatan
              </th>
            </tr>
          </thead>
          <tbody>
            {data.history.map((day) => (
              <tr
                key={day.date}
                className={cn(
                  "border-b last:border-0",
                  day.date === data.date && "bg-primary-soft/50",
                )}
              >
                <th scope="row" className="px-5 py-3 text-left font-medium whitespace-nowrap">
                  {shortDayLabel(day.date)}
                </th>
                <td className="px-3 py-3 text-right tabular">{day.transactionCount}</td>
                <td className="px-3 py-3 text-right tabular">
                  {day.closing ? formatRupiah(day.closing.expectedCash) : "–"}
                </td>
                <td className="px-3 py-3 text-right tabular">
                  {day.closing ? formatRupiah(day.closing.actualCash) : "–"}
                </td>
                <td
                  className={cn(
                    "px-3 py-3 text-right font-medium whitespace-nowrap tabular",
                    day.closing?.status === "DEFICIT" && "text-danger",
                    day.closing?.status === "SURPLUS" && "text-info",
                  )}
                >
                  {day.closing ? signedRupiah(day.closing.difference) : "–"}
                </td>
                <td className="px-3 py-3">
                  <StatusBadge day={day} />
                </td>
                <td className="max-w-64 px-5 py-3">
                  {openable(day) && day.transactionCount ? (
                    <Button variant="link" className="h-auto px-0" onClick={() => onOpen(day.date)}>
                      Tutup kasir tanggal ini
                    </Button>
                  ) : (
                    <span className="line-clamp-2 text-muted-foreground">
                      {day.closing?.notes ?? ""}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="divide-y md:hidden">
        {data.history.map((day) => (
          <li
            key={day.date}
            className={cn("space-y-1.5 px-4 py-3", day.date === data.date && "bg-primary-soft/50")}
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
    </section>
  );
}
