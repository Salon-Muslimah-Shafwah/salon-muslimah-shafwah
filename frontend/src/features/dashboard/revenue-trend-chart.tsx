import { Area, CartesianGrid, ComposedChart, Line, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, type ChartConfig } from "@/components/ui/chart";
import { formatRupiah } from "@/lib/format";
import {
  formatCompactRupiah,
  type Granularity,
  type granularityOptions,
  type TrendPoint,
} from "./aggregate";
import { DashboardCard } from "./dashboard-card";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

const DESCRIPTIONS: Record<Granularity, string> = {
  day: "Per hari, dibanding periode lalu",
  week: "Per minggu (Senin–Minggu)",
  month: "Per bulan",
};
const CHART_CONFIG = {
  omzet: { label: "Omzet", color: "var(--chart-1)" },
  previous: { label: "Periode lalu", color: "var(--chart-3)" },
} satisfies ChartConfig;

const UNITS: Record<Granularity, string> = { day: "hari", week: "minggu", month: "bulan" };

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
    <div className="rounded-lg border border-border/50 bg-background px-2.5 py-1.5 text-xs shadow-xl tabular">
      <p className="font-medium">
        {point.title}
        {point.partial && " (tidak penuh)"} · {formatRupiah(point.omzet)} · {point.transaksi}{" "}
        transaksi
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
        <span className="size-2.5 rounded-[2px]" style={{ background: color }} aria-hidden />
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
  options,
  onGranularity,
  currentLabel,
  className,
}: {
  points: TrendPoint[];
  granularity: Granularity;
  options: ReturnType<typeof granularityOptions>;
  onGranularity: (next: Granularity) => void;
  currentLabel: string;
  className?: string;
}) {
  const showPrevious = granularity === "day";
  const choices = options.filter((option) => !option.disabledReason);
  return (
    <DashboardCard
      className={className}
      title="Tren Omzet"
      description={DESCRIPTIONS[granularity]}
      action={
        choices.length > 1 && (
          <ToggleGroup
            type="single"
            variant="outline"
            aria-label="Kelompokkan tren"
            className="print:hidden"
            value={granularity}
            onValueChange={(value) => {
              const option = options.find((item) => item.value === value);
              if (option && !option.disabledReason) onGranularity(option.value);
            }}
          >
            {options.map((option) => (
              <ToggleGroupItem
                key={option.value}
                value={option.value}
                aria-disabled={option.disabledReason ? true : undefined}
                title={option.disabledReason ?? undefined}
                className={
                  option.disabledReason
                    ? "cursor-not-allowed opacity-45 hover:bg-transparent hover:text-muted-foreground"
                    : undefined
                }
              >
                {option.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        )
      }
    >
      <div className="-mt-1 flex flex-wrap items-center justify-end gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <LegendItem bar color="var(--chart-1)" label={currentLabel} />
        {showPrevious && <LegendItem dashed color="var(--chart-3)" label="Periode lalu" />}
      </div>
      <div role="img" aria-label="Grafik tren omzet, rinciannya ada di tabel">
        <ChartContainer
          config={CHART_CONFIG}
          className="aspect-auto h-60 w-full md:h-64 [.printing-dashboard_&]:h-44"
        >
          <ComposedChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id="fillOmzet" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--color-omzet)" stopOpacity={0.6} />
                <stop offset="95%" stopColor="var(--color-omzet)" stopOpacity={0.05} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              interval="preserveStartEnd"
              minTickGap={24}
            />
            <YAxis
              width={84}
              tickLine={false}
              axisLine={false}
              tickFormatter={(value: number) => formatCompactRupiah(value)}
            />
            <ChartTooltip
              cursor={false}
              content={({ active, payload }) => (
                <TrendTooltip active={active} payload={payload} showPrevious={showPrevious} />
              )}
            />
            <Area
              dataKey="omzet"
              type="monotone"
              fill="url(#fillOmzet)"
              stroke="var(--color-omzet)"
              strokeWidth={2}
              isAnimationActive={false}
            />
            {showPrevious && (
              <Line
                type="monotone"
                dataKey="previous"
                stroke="var(--color-previous)"
                strokeWidth={2}
                strokeDasharray="5 4"
                dot={false}
                activeDot={false}
                isAnimationActive={false}
              />
            )}
          </ComposedChart>
        </ChartContainer>
      </div>
      <table className="sr-only">
        <caption>Omzet per {UNITS[granularity]}</caption>
        <thead>
          <tr>
            <th scope="col">
              {granularity === "day" ? "Tanggal" : granularity === "week" ? "Minggu" : "Bulan"}
            </th>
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
