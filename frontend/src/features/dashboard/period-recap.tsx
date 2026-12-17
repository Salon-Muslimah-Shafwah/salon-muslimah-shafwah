import { TrendingDown, TrendingUp } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";
import { formatPercent, periodRows, type Granularity, type TrendPoint } from "./aggregate";
import { DashboardCard } from "./dashboard-card";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const TITLES: Record<Granularity, string> = { day: "Hari", week: "Minggu", month: "Bulan" };
const DESCRIPTIONS: Record<Granularity, string> = {
  day: "Per hari",
  week: "Per minggu (Senin–Minggu), pertumbuhan dibanding minggu sebelumnya",
  month: "Per bulan, pertumbuhan dibanding bulan sebelumnya",
};

/** Pertumbuhan terhadap baris sebelumnya: ikon + angka, tidak hanya warna. */
function Growth({ value }: { value: number | null }) {
  if (value === null) return <span className="text-muted-foreground">—</span>;
  const flat = Math.abs(value) < 0.05;
  const up = value > 0;
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold tabular",
        flat
          ? "bg-muted text-muted-foreground"
          : up
            ? "bg-success/10 text-success"
            : "bg-danger/10 text-danger",
      )}
    >
      {!flat && <Icon className="size-3.5" aria-hidden />}
      <span className="sr-only">{flat ? "Tetap" : up ? "Naik" : "Turun"}</span>
      {formatPercent(Math.abs(value))}
    </span>
  );
}

/**
 * Tabel rekap per minggu/bulan (SCRUM-25). Total dijumlah dari ember yang sama dengan grafik,
 * jadi selalu sama dengan KPI omzet dan transaksi.
 */
export function PeriodRecap({
  points,
  granularity,
  className,
}: {
  points: TrendPoint[];
  granularity: Granularity;
  className?: string;
}) {
  const { rows, total } = periodRows(points);
  return (
    <DashboardCard
      title="Rekap per Periode"
      description={DESCRIPTIONS[granularity]}
      // Tabel panjang boleh berlanjut ke halaman berikutnya saat dicetak, per baris utuh.
      className={cn("print:break-inside-auto", className)}
    >
      <Table containerClassName="-mx-4 w-auto max-h-[28rem] overflow-auto md:-mx-5 print:-mx-4 print:max-h-none print:overflow-visible">
        {/* Garis header/total memakai inset shadow di sel: border tabel (collapse) tidak ikut sticky. */}
        <TableHeader className="sticky top-0 z-10 bg-background text-left text-muted-foreground print:static [&>tr>*]:shadow-[inset_0_-1px_0_var(--border)]">
          <TableRow>
            <TableHead scope="col" className="px-4 py-2.5 font-medium md:pl-5">
              {TITLES[granularity]}
            </TableHead>
            <TableHead
              scope="col"
              className="hidden px-3 py-2.5 text-right font-medium sm:table-cell print:table-cell"
            >
              Transaksi
            </TableHead>
            <TableHead scope="col" className="px-3 py-2.5 text-right font-medium">
              Omzet
            </TableHead>
            <TableHead
              scope="col"
              className="hidden px-3 py-2.5 text-right font-medium sm:table-cell print:table-cell"
            >
              Rata-rata
            </TableHead>
            <TableHead scope="col" className="px-4 py-2.5 text-right font-medium md:pr-5">
              Pertumbuhan
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.key} className="print:break-inside-avoid">
              <TableHead
                scope="row"
                className="px-4 py-2.5 text-left font-normal md:pl-5 print:py-1.5"
              >
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="tabular">{row.title}</span>
                  {row.partial && (
                    <Badge
                      variant="secondary"
                      title="Periode terpotong rentang yang dipilih, jadi tidak dibandingkan"
                    >
                      tidak penuh
                    </Badge>
                  )}
                </span>
              </TableHead>
              <TableCell className="hidden px-3 py-2.5 text-right tabular sm:table-cell print:table-cell print:py-1.5">
                {row.transaksi.toLocaleString("id-ID")}
              </TableCell>
              <TableCell className="px-3 py-2.5 text-right font-medium tabular print:py-1.5">
                {formatRupiah(row.omzet)}
              </TableCell>
              <TableCell className="hidden px-3 py-2.5 text-right text-muted-foreground tabular sm:table-cell print:table-cell print:py-1.5">
                {formatRupiah(row.average)}
              </TableCell>
              <TableCell className="px-4 py-2.5 text-right md:pr-5 print:py-1.5">
                <Growth value={row.growth} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
        <TableFooter className="sticky bottom-0 bg-card font-semibold print:static print:table-row-group [&>tr>*]:shadow-[inset_0_2px_0_var(--border)]">
          <TableRow>
            <TableHead scope="row" className="px-4 py-2.5 text-left md:pl-5 print:py-1.5">
              Total
            </TableHead>
            <TableCell className="hidden px-3 py-2.5 text-right tabular sm:table-cell print:table-cell print:py-1.5">
              {total.transaksi.toLocaleString("id-ID")}
            </TableCell>
            <TableCell className="px-3 py-2.5 text-right tabular print:py-1.5">
              {formatRupiah(total.omzet)}
            </TableCell>
            <TableCell className="hidden px-3 py-2.5 text-right tabular sm:table-cell print:table-cell print:py-1.5">
              {formatRupiah(total.average)}
            </TableCell>
            <TableCell className="px-4 py-2.5 md:pr-5 print:py-1.5" />
          </TableRow>
        </TableFooter>
      </Table>
      <p className="text-xs text-muted-foreground">
        Omzet setelah diskon voucher. Komisi per periode belum tersedia di laporan; lihat halaman
        Komisi.
      </p>
    </DashboardCard>
  );
}
