import { useId } from "react";
import {
  Bar,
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

function LegendItem({
  dashed,
  bar,
  color,
  label,
}: {
  dashed?: boolean;
  bar?: boolean;
  color: string;
  label: string;
}) {
  if (bar)
    return (
      <span className="inline-flex items-center gap-1.5">
        <span className="size-2.5 rounded-full" style={{ background: color }} aria-hidden />
        {label}
      </span>
    );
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
  const gradientId = `omzet-${useId().replace(/:/g, "")}`;
  return (
    <DashboardCard
      className={className}
      title={granularity === "day" ? "Tren Omzet Harian" : "Tren Omzet Bulanan"}
      description={granularity === "month" ? "Rentang panjang dikelompokkan per bulan." : undefined}
      action={
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <LegendItem bar color="var(--chart-1)" label={currentLabel} />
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
              {/* Satu-satunya gradien di aplikasi: isian batang omzet, hijau pekat ke pudar. */}
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.95} />
                <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0.45} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 13, fill: "var(--muted-foreground)" }}
              interval="preserveStartEnd"
              minTickGap={24}
            />
            <YAxis
              width={84}
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 13, fill: "var(--muted-foreground)" }}
              tickFormatter={(value: number) => formatCompactRupiah(value)}
            />
            <Tooltip
              cursor={{ fill: "var(--muted)", opacity: 0.8 }}
              content={({ active, payload }) => (
                <TrendTooltip active={active} payload={payload} showPrevious={showPrevious} />
              )}
            />
            <Bar
              dataKey="omzet"
              fill={`url(#${gradientId})`}
              radius={[4, 4, 0, 0]}
              maxBarSize={28}
              isAnimationActive={false}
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
          </ComposedChart>
        </ResponsiveContainer>
      </div>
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
