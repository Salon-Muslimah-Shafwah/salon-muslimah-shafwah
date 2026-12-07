import { TrendingDown, TrendingUp } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";
import { formatPercent, periodRows, type Granularity, type TrendPoint } from "./aggregate";
import { DashboardCard } from "./dashboard-card";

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
        "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-semibold tabular",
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
      <div className="-mx-4 -mt-4 max-h-[28rem] overflow-auto md:-mx-5 md:-mt-5 print:-mx-4 print:-mt-4 print:max-h-none print:overflow-visible">
        <table className="w-full text-sm">
          {/* Garis header/total memakai inset shadow di sel: border tabel (collapse) tidak ikut sticky. */}
          <thead className="sticky top-0 z-10 bg-muted text-left text-xs text-muted-foreground print:static [&>tr>*]:shadow-[inset_0_-1px_0_var(--border)]">
            <tr>
              <th scope="col" className="px-4 py-2.5 font-medium md:pl-5">
                {TITLES[granularity]}
              </th>
              <th
                scope="col"
                className="hidden px-3 py-2.5 text-right font-medium sm:table-cell print:table-cell"
              >
                Transaksi
              </th>
              <th scope="col" className="px-3 py-2.5 text-right font-medium">
                Omzet
              </th>
              <th
                scope="col"
                className="hidden px-3 py-2.5 text-right font-medium sm:table-cell print:table-cell"
              >
                Rata-rata
              </th>
              <th scope="col" className="px-4 py-2.5 text-right font-medium md:pr-5">
                Pertumbuhan
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((row) => (
              <tr key={row.key} className="print:break-inside-avoid">
                <th scope="row" className="px-4 py-2.5 text-left font-normal md:pl-5 print:py-1.5">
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
                </th>
                <td className="hidden px-3 py-2.5 text-right tabular sm:table-cell print:table-cell print:py-1.5">
                  {row.transaksi.toLocaleString("id-ID")}
                </td>
                <td className="px-3 py-2.5 text-right font-medium tabular print:py-1.5">
                  {formatRupiah(row.omzet)}
                </td>
                <td className="hidden px-3 py-2.5 text-right text-muted-foreground tabular sm:table-cell print:table-cell print:py-1.5">
                  {formatRupiah(row.average)}
                </td>
                <td className="px-4 py-2.5 text-right md:pr-5 print:py-1.5">
                  <Growth value={row.growth} />
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot className="sticky bottom-0 bg-card font-semibold print:static print:table-row-group [&>tr>*]:shadow-[inset_0_2px_0_var(--border)]">
            <tr>
              <th scope="row" className="px-4 py-2.5 text-left md:pl-5 print:py-1.5">
                Total
              </th>
              <td className="hidden px-3 py-2.5 text-right tabular sm:table-cell print:table-cell print:py-1.5">
                {total.transaksi.toLocaleString("id-ID")}
              </td>
              <td className="px-3 py-2.5 text-right tabular print:py-1.5">
                {formatRupiah(total.omzet)}
              </td>
              <td className="hidden px-3 py-2.5 text-right tabular sm:table-cell print:table-cell print:py-1.5">
                {formatRupiah(total.average)}
              </td>
              <td className="px-4 py-2.5 md:pr-5 print:py-1.5" />
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">
        Omzet setelah diskon voucher. Komisi per periode belum tersedia di laporan; lihat halaman
        Komisi.
      </p>
    </DashboardCard>
  );
}
