import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { LeafShape } from "./brand";
import { IconBadge, type Tone } from "./stat-card";

/** Panel hijau untuk satu angka terpenting di halaman; paling banyak satu per halaman. */
export function MetricPanel({
  label,
  value,
  children,
  className,
}: {
  label: string;
  value: string;
  /** Keterangan atau aksi di bawah angka; teksnya sudah terang. */
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative flex min-w-0 flex-col justify-between gap-5 overflow-hidden rounded-2xl bg-primary p-5 text-primary-foreground md:p-6",
        className,
      )}
    >
      <LeafShape className="-right-10 -bottom-16 size-52 text-primary-deep/55" />
      <p className="relative text-base font-medium">{label}</p>
      <div className="relative space-y-3">
        <p
          className="font-heading text-[2.25rem] leading-none font-bold tabular lg:text-[2.5rem]"
          title={value}
        >
          {value}
        </p>
        {children && <div className="text-sm text-on-primary">{children}</div>}
      </div>
    </div>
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
        !bare && "rounded-2xl border bg-card shadow-card",
        className,
      )}
    >
      {facts.map(({ label: name, value, icon, tone, note, action }) => (
        <div
          key={name}
          className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-3.5 sm:grid-cols-[auto_minmax(0,1fr)] sm:grid-rows-[auto_auto_1fr_auto] sm:px-5 sm:py-5"
        >
          <IconBadge icon={icon} tone={tone} className="row-span-2 size-9 sm:row-span-1" />
          <dt className="min-w-0 self-end text-sm font-medium text-muted-foreground sm:self-center">
            {name}
          </dt>
          <dd className="row-span-2 text-right font-heading text-xl leading-tight font-bold tabular sm:col-span-2 sm:row-span-1 sm:mt-3 sm:text-left sm:text-2xl">
            {value}
          </dd>
          {note && (
            <dd className="col-start-2 self-start text-xs text-muted-foreground sm:col-span-2 sm:col-start-1 sm:mt-1">
              {note}
            </dd>
          )}
          {action && <dd className="col-span-full row-start-4 mt-4 max-sm:hidden">{action}</dd>}
        </div>
      ))}
    </dl>
  );
}
