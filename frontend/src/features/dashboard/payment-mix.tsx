import { formatRupiah } from "@/lib/format";
import type { Report } from "@/types/api";
import { formatPercent, paymentSlices } from "./aggregate";
import { DashboardCard, EmptyNote } from "./dashboard-card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

/** Warna mengikuti metode bayar (bukan peringkat), supaya tidak berpindah saat datanya berubah. */
const COLORS: Record<string, string> = {
  CASH: "var(--chart-1)",
  QRIS: "var(--chart-2)",
  TRANSFER: "var(--chart-4)",
};

/**
 * Porsi omzet per metode bayar sebagai satu batang 100% bersegmen (celah 2px) dan tabel kecil.
 * Tabel memberi label dan angka, jadi warna tidak menjadi satu-satunya penanda.
 */
export function PaymentMix({
  payments,
  className,
}: {
  payments: Report["payments"];
  className?: string;
}) {
  const slices = paymentSlices(payments);
  const total = slices.reduce((sum, slice) => sum + slice.transaksi, 0);
  const omzet = slices.reduce((sum, slice) => sum + slice.omzet, 0);
  return (
    <DashboardCard
      title="Metode Pembayaran"
      description={`Porsi menurut omzet · ${total.toLocaleString("id-ID")} transaksi`}
      className={className}
    >
      {total === 0 || omzet === 0 ? (
        <EmptyNote>Belum ada pembayaran di periode ini.</EmptyNote>
      ) : (
        <>
          <div className="flex h-2.5 gap-0.5" role="img" aria-label="Porsi omzet per metode">
            {slices
              .filter((slice) => slice.omzet > 0)
              .map((slice) => (
                <div
                  key={slice.metode}
                  className="h-full first:rounded-l-full last:rounded-r-full"
                  style={{
                    flexGrow: slice.omzet,
                    background: COLORS[slice.metode] ?? "var(--chart-3)",
                  }}
                  title={`${slice.label}: ${formatRupiah(slice.omzet)} (${formatPercent(slice.percent)})`}
                />
              ))}
          </div>
          <Table className="w-full text-sm [&_td]:px-1.5 [&_th]:px-1.5 [&_tr>*:first-child]:pl-0 [&_tr>*:last-child]:pr-0">
            <TableHeader className="text-left text-xs text-muted-foreground">
              <TableRow className="border-b">
                <TableHead className="pb-2 font-medium">Metode</TableHead>
                <TableHead className="pb-2 text-right font-medium">Omzet</TableHead>
                <TableHead className="pb-2 text-right font-medium">Porsi</TableHead>
                <TableHead className="hidden pb-2 text-right font-medium sm:table-cell print:table-cell">
                  Transaksi
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {slices.map((slice) => (
                <TableRow key={slice.metode}>
                  <TableCell className="py-2.5">
                    <span className="flex items-center gap-2">
                      <span
                        className="size-2.5 shrink-0 rounded-full"
                        style={{ background: COLORS[slice.metode] ?? "var(--chart-3)" }}
                        aria-hidden
                      />
                      {slice.label}
                    </span>
                  </TableCell>
                  <TableCell className="py-2.5 text-right tabular">
                    {formatRupiah(slice.omzet)}
                  </TableCell>
                  <TableCell className="py-2.5 text-right font-medium tabular">
                    {formatPercent(slice.percent)}
                  </TableCell>
                  <TableCell
                    className="hidden py-2.5 text-right text-muted-foreground tabular sm:table-cell print:table-cell"
                    title={`${formatPercent(slice.transaksiPercent)} dari transaksi`}
                  >
                    {slice.transaksi.toLocaleString("id-ID")}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </>
      )}
    </DashboardCard>
  );
}
