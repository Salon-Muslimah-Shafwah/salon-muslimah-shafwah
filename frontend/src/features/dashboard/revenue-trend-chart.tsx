import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatRupiah } from "@/lib/format";
import { formatCompactRupiah, type TrendPoint } from "./aggregate";
import { DashboardCard } from "./dashboard-card";

function TrendTooltip({
  active,
  payload,
  showPrevious,
}: {
  active?: boolean;
  payload?: readonly { payload?: unknown }[];
  showPrevious: boolean;
}) {
  const point = payload?.[0]?.payload as TrendPoint | undefined;
  if (!active || !point) return null;
  return (
    <div className="rounded-lg border bg-card px-3 py-2 text-xs shadow-md tabular">
      <p className="font-medium">
        {point.title} · {formatRupiah(point.omzet)} · {point.transaksi} transaksi
      </p>
      {showPrevious && point.previous !== null && (
        <p className="mt-0.5 text-muted-foreground">Periode lalu: {formatRupiah(point.previous)}</p>
      )}
    </div>
  );
}

function LegendItem({ dashed, color, label }: { dashed?: boolean; color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <svg width="16" height="4" aria-hidden>
        <line
          x1="0"
          y1="2"
          x2="16"
          y2="2"
          stroke={color}
          strokeWidth="2"
          strokeDasharray={dashed ? "4 3" : undefined}
        />
      </svg>
      {label}
    </span>
  );
}

export function RevenueTrendChart({
  points,
  granularity,
  currentLabel,
  className,
}: {
  points: TrendPoint[];
  granularity: "day" | "month";
  currentLabel: string;
  className?: string;
}) {
  const showPrevious = granularity === "day";
  return (
    <DashboardCard
      className={className}
      title={granularity === "day" ? "Tren Omzet Harian" : "Tren Omzet Bulanan"}
      description={granularity === "month" ? "Rentang panjang dikelompokkan per bulan." : undefined}
      action={
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <LegendItem color="var(--chart-1)" label={currentLabel} />
          {showPrevious && <LegendItem dashed color="var(--chart-3)" label="Periode lalu" />}
        </div>
      }
    >
      <div
        className="h-60 md:h-64"
        role="img"
        aria-label="Grafik tren omzet, rinciannya ada di tabel"
      >
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id="omzet-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.18} />
                <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
              interval="preserveStartEnd"
              minTickGap={18}
            />
            <YAxis
              width={78}
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
              tickFormatter={(value: number) => formatCompactRupiah(value)}
            />
            <Tooltip
              cursor={{ stroke: "var(--muted-foreground)", strokeDasharray: "3 3" }}
              content={({ active, payload }) => (
                <TrendTooltip active={active} payload={payload} showPrevious={showPrevious} />
              )}
            />
            {showPrevious && (
              <Line
                type="monotone"
                dataKey="previous"
                stroke="var(--chart-3)"
                strokeWidth={2}
                strokeDasharray="5 4"
                dot={false}
                activeDot={false}
                isAnimationActive={false}
              />
            )}
            <Area
              type="monotone"
              dataKey="omzet"
              stroke="var(--chart-1)"
              strokeWidth={2}
              fill="url(#omzet-fill)"
              isAnimationActive={false}
              activeDot={{ r: 4, stroke: "var(--card)", strokeWidth: 2, fill: "var(--chart-1)" }}
              dot={(props: { cx?: number; cy?: number; index?: number; payload?: TrendPoint }) =>
                props.payload?.weekend && props.cx !== undefined && props.cy !== undefined ? (
                  <circle
                    key={props.index}
                    cx={props.cx}
                    cy={props.cy}
                    r={3}
                    fill="var(--chart-2)"
                    stroke="var(--card)"
                    strokeWidth={2}
                  />
                ) : (
                  <g key={props.index} />
                )
              }
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      {showPrevious && (
        <p className="-mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
          <span className="inline-block size-2 rounded-full bg-chart-2" aria-hidden />
          Titik pink menandai Sabtu–Minggu.
        </p>
      )}
      <table className="sr-only">
        <caption>Omzet per {granularity === "day" ? "hari" : "bulan"}</caption>
        <thead>
          <tr>
            <th scope="col">{granularity === "day" ? "Tanggal" : "Bulan"}</th>
            <th scope="col">Omzet</th>
            <th scope="col">Transaksi</th>
          </tr>
        </thead>
        <tbody>
          {points.map((point) => (
            <tr key={point.key}>
              <th scope="row">{point.title}</th>
              <td>{formatRupiah(point.omzet)}</td>
              <td>{point.transaksi}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </DashboardCard>
  );
}
