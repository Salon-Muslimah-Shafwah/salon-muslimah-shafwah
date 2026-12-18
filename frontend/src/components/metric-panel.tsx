import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { Tone } from "./stat-card";

/** Kartu untuk satu angka terpenting di halaman: angka paling besar, tetap netral. */
export function MetricPanel({
  label,
  value,
  children,
  className,
}: {
  label: string;
  value: string;
  /** Keterangan atau aksi di bawah angka. */
  children?: ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn("@container/card min-w-0 justify-between gap-4 py-5 shadow-xs", className)}>
      <CardHeader className="px-5">
        <CardDescription>{label}</CardDescription>
        <CardTitle
          className="truncate text-3xl font-semibold tracking-tight tabular @[320px]/card:text-4xl"
          title={value}
        >
          {value}
        </CardTitle>
      </CardHeader>
      {children && (
        <CardContent className="px-5 text-sm text-muted-foreground">{children}</CardContent>
      )}
    </Card>
  );
}

export interface Fact {
  label: string;
  value: ReactNode;
  icon: LucideIcon;
  tone: Tone;
  note?: ReactNode;
  /** Tombol di bawah angka; disembunyikan di HP supaya kartunya tetap pendek. */
  action?: ReactNode;
}

/**
 * Beberapa angka pendamping dalam satu kartu: kolom bergaris di tablet/laptop, baris di HP. `bare`
 * = tanpa bingkai, untuk ditaruh di dalam kartu lain.
 */
export function FactCard({
  label,
  facts,
  bare = false,
  className,
}: {
  label: string;
  facts: Fact[];
  bare?: boolean;
  className?: string;
}) {
  return (
    <dl
      aria-label={label}
      className={cn(
        "grid min-w-0 divide-y sm:auto-cols-fr sm:grid-flow-col sm:divide-x sm:divide-y-0",
        !bare && "rounded-xl border bg-card shadow-xs",
        className,
      )}
    >
      {facts.map(({ label: name, value, icon: Icon, note, action }) => (
        <div
          key={name}
          className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-3.5 sm:grid-cols-[minmax(0,1fr)_auto] sm:grid-rows-[auto_auto_1fr_auto] sm:px-5 sm:py-5"
        >
          <dt className="min-w-0 self-end text-sm text-muted-foreground sm:self-center">{name}</dt>
          <Icon
            className="hidden size-4 text-muted-foreground sm:col-start-2 sm:row-start-1 sm:block"
            aria-hidden
          />
          <dd className="row-span-2 text-right text-xl leading-tight font-semibold tabular sm:col-span-2 sm:row-span-1 sm:mt-2 sm:text-left sm:text-2xl">
            {value}
          </dd>
          {note && (
            <dd className="col-start-1 self-start text-xs text-muted-foreground sm:col-span-2 sm:mt-1">
              {note}
            </dd>
          )}
          {action && <dd className="col-span-full row-start-4 mt-4 max-sm:hidden">{action}</dd>}
        </div>
      ))}
    </dl>
  );
}
