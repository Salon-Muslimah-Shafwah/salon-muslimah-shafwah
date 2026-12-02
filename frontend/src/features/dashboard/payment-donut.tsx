import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { formatRupiah } from "@/lib/format";
import type { Report } from "@/types/api";
import { formatPercent, paymentSlices } from "./aggregate";
import { DashboardCard, EmptyNote } from "./dashboard-card";

/** Warna mengikuti metode bayar (bukan peringkat), supaya tidak berpindah saat datanya berubah. */
const COLORS: Record<string, string> = {
  CASH: "var(--chart-1)",
  QRIS: "var(--chart-2)",
  TRANSFER: "var(--chart-3)",
};

type Slice = ReturnType<typeof paymentSlices>[number];

export function PaymentDonut({
  payments,
  className,
}: {
  payments: Report["payments"];
  className?: string;
}) {
  const slices = paymentSlices(payments);
  const total = slices.reduce((sum, slice) => sum + slice.transaksi, 0);
  return (
    <DashboardCard title="Metode Pembayaran" className={className}>
      {total === 0 ? (
        <EmptyNote>Belum ada pembayaran di periode ini.</EmptyNote>
      ) : (
        <>
          <div className="relative mx-auto h-48 w-full max-w-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={slices}
                  dataKey="transaksi"
                  nameKey="label"
                  innerRadius="68%"
                  outerRadius="100%"
                  stroke="var(--card)"
                  strokeWidth={2}
                  startAngle={90}
                  endAngle={-270}
                  isAnimationActive={false}
                >
                  {slices.map((slice) => (
                    <Cell key={slice.metode} fill={COLORS[slice.metode] ?? "var(--chart-4)"} />
                  ))}
                </Pie>
                <Tooltip
                  content={({ active, payload }) => {
                    const slice = payload?.[0]?.payload as Slice | undefined;
                    if (!active || !slice) return null;
                    return (
                      <div className="rounded-lg border bg-card px-3 py-2 text-xs shadow-md tabular">
                        <p className="font-medium">{slice.label}</p>
                        <p>
                          {slice.transaksi} transaksi · {formatPercent(slice.percent)}
                        </p>
                        <p className="text-muted-foreground">{formatRupiah(slice.omzet)}</p>
                      </div>
                    );
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-semibold tabular">
                {total.toLocaleString("id-ID")}
              </span>
              <span className="text-xs text-muted-foreground">transaksi</span>
            </div>
          </div>
          <ul className="space-y-2 text-sm">
            {slices.map((slice) => (
              <li key={slice.metode} className="flex items-center gap-2">
                <span
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ background: COLORS[slice.metode] ?? "var(--chart-4)" }}
                  aria-hidden
                />
                <span className="mr-auto">{slice.label}</span>
                <span className="font-medium tabular">{formatPercent(slice.percent)}</span>
                <span className="w-14 text-right text-muted-foreground tabular">
                  {slice.transaksi}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </DashboardCard>
  );
}
