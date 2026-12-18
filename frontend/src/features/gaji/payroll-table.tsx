import { ChevronRight, Printer } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/user-avatar";
import { formatRupiah } from "@/lib/format";
import type { Id, PayrollPreviewRow } from "@/types/api";
import { payrollSummary, STATUS_BADGE, statusLabel, type PayrollTotals } from "./salary";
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

function StatusBadge({ row }: { row: PayrollPreviewRow }) {
  const status = payrollSummary(row).status;
  return <Badge variant={STATUS_BADGE[status].variant}>{statusLabel(status, row.payroll)}</Badge>;
}

const money = (value: number | null) => (value === null ? "—" : formatRupiah(value));

/** Tabel rekap gaji bulanan; baris dipilih untuk membuka panel stylist. */
export function PayrollTable({
  rows,
  totals,
  onOpen,
  onSlip,
}: {
  rows: PayrollPreviewRow[];
  totals: PayrollTotals;
  onOpen: (id: Id) => void;
  onSlip: (id: Id) => void;
}) {
  const summaries = rows.map((row) => ({ row, summary: payrollSummary(row) }));
  const sum = (pick: (s: ReturnType<typeof payrollSummary>) => number | null) =>
    summaries.reduce((total, { summary }) => total + Math.round((pick(summary) ?? 0) * 100), 0) /
    100;
  const counted = summaries.filter(({ summary }) => summary.total !== null).length;

  return (
    <Card
      role="region"
      aria-labelledby="gaji-recap-title"
      className="py-0 gap-0 flex min-w-0 flex-col shadow-xs"
    >
      <div className="border-b px-4 py-3.5 md:px-5">
        <h3 id="gaji-recap-title" className="text-base leading-snug font-semibold">
          Rekap gaji stylist
        </h3>
        <p className="text-xs text-muted-foreground">
          Pilih stylist untuk mengisi hari kerja, membuat rekap, menambah kasbon dan membayar
        </p>
      </div>

      <div className="hidden lg:block">
        <Table className="w-full text-sm [&_td]:whitespace-normal [&_th]:whitespace-normal">
          <TableHeader className="border-b text-left text-muted-foreground">
            <TableRow>
              <TableHead className="px-4 py-3 font-medium md:pl-5">Stylist</TableHead>
              <TableHead className="px-3 py-3 text-right font-medium">Hari kerja</TableHead>
              <TableHead className="px-3 py-3 text-right font-medium">Komisi</TableHead>
              <TableHead className="hidden px-3 py-3 xl:table-cell text-right font-medium">
                Pokok + harian
              </TableHead>
              <TableHead className="hidden px-3 py-3 xl:table-cell text-right font-medium">
                Bonus
              </TableHead>
              <TableHead className="hidden px-3 py-3 xl:table-cell text-right font-medium">
                Potongan
              </TableHead>
              <TableHead className="px-3 py-3 text-right font-medium">Total gaji</TableHead>
              <TableHead className="px-3 py-3 font-medium">Status</TableHead>
              <TableHead className="px-4 py-3 md:pr-5">
                <span className="sr-only">Aksi</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {summaries.map(({ row, summary }) => (
              <TableRow
                key={row.staffId}
                className="group cursor-pointer transition-colors duration-150 hover:bg-muted/50"
                onClick={() => onOpen(row.staffId)}
              >
                <TableCell className="px-4 py-2.5 md:pl-5">
                  <button
                    type="button"
                    className="flex min-h-10 items-center gap-3 rounded-md text-left font-semibold underline-offset-4 decoration-foreground/30 outline-none group-hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                    onClick={(event) => {
                      event.stopPropagation();
                      onOpen(row.staffId);
                    }}
                  >
                    <UserAvatar name={row.nama} size="sm" />
                    {row.nama}
                  </button>
                </TableCell>
                <TableCell className="px-3 py-2.5 text-right whitespace-nowrap tabular">
                  {summary.workDays ?? "—"}
                  {summary.status === "draft" && (
                    <span className="ml-1 text-xs text-muted-foreground">saran</span>
                  )}
                </TableCell>
                <TableCell className="px-3 py-2.5 text-right tabular">
                  {formatRupiah(summary.komisi)}
                </TableCell>
                <TableCell className="hidden px-3 xl:table-cell py-2.5 text-right tabular">
                  {money(summary.fixed)}
                </TableCell>
                <TableCell className="hidden px-3 xl:table-cell py-2.5 text-right tabular">
                  {money(summary.bonus)}
                </TableCell>
                <TableCell className="hidden px-3 xl:table-cell py-2.5 text-right tabular">
                  {summary.potongan ? `−${formatRupiah(summary.potongan)}` : "—"}
                </TableCell>
                <TableCell className="px-3 py-2.5 text-right font-semibold tabular">
                  {money(summary.total)}
                </TableCell>
                <TableCell className="px-3 py-2.5">
                  <StatusBadge row={row} />
                </TableCell>
                <TableCell className="px-4 py-1.5 text-right md:pr-3">
                  {row.payroll ? (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Cetak slip gaji ${row.nama}`}
                      title="Cetak slip gaji"
                      onClick={(event) => {
                        event.stopPropagation();
                        onSlip(row.staffId);
                      }}
                    >
                      <Printer />
                    </Button>
                  ) : (
                    <ChevronRight className="ml-auto size-4 text-muted-foreground" aria-hidden />
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter className="border-t bg-muted/40 font-semibold">
            <TableRow>
              <TableCell className="px-4 py-3 md:pl-5" colSpan={2}>
                Total {counted} stylist
              </TableCell>
              <TableCell className="px-3 py-3 text-right tabular">
                {formatRupiah(totals.komisi)}
              </TableCell>
              <TableCell className="px-3 py-3 text-right tabular">
                {formatRupiah(sum((s) => s.fixed))}
              </TableCell>
              <TableCell className="px-3 py-3 text-right tabular">
                {formatRupiah(sum((s) => s.bonus))}
              </TableCell>
              <TableCell className="hidden px-3 py-3 text-right tabular xl:table-cell">
                {sum((s) => s.potongan) ? `−${formatRupiah(sum((s) => s.potongan))}` : "—"}
              </TableCell>
              <TableCell className="px-3 py-3 text-right tabular">
                {formatRupiah(totals.total)}
              </TableCell>
              <TableCell className="px-4 py-3" colSpan={2} />
            </TableRow>
          </TableFooter>
        </Table>
      </div>

      <ul className="divide-y lg:hidden">
        {summaries.map(({ row, summary }) => (
          <li key={row.staffId}>
            <button
              type="button"
              onClick={() => onOpen(row.staffId)}
              className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors active:bg-muted md:px-5"
            >
              <UserAvatar name={row.nama} />
              <span className="min-w-0 flex-1 leading-tight">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="truncate font-semibold">{row.nama}</span>
                  <StatusBadge row={row} />
                </span>
                <span className="mt-1 block text-xs text-muted-foreground tabular">
                  {summary.workDays === null
                    ? `Komisi ${formatRupiah(summary.komisi)}`
                    : `${summary.workDays} hari · komisi ${formatRupiah(summary.komisi)}`}
                </span>
              </span>
              <span className="shrink-0 text-right font-semibold tabular">
                {money(summary.total)}
              </span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            </button>
          </li>
        ))}
        <li className="flex items-center justify-between gap-3 bg-muted/40 px-4 py-3 font-semibold md:px-5">
          <span>Total {counted} stylist</span>
          <span className="tabular">{formatRupiah(totals.total)}</span>
        </li>
      </ul>
    </Card>
  );
}
