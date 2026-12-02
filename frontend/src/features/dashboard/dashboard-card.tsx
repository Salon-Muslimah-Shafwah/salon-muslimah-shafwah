import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Kartu panel dashboard: judul, aksi opsional di kanan, isi bebas. */
export function DashboardCard({
  title,
  description,
  action,
  className,
  children,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className={cn(
        "flex min-w-0 flex-col gap-4 rounded-lg border bg-card p-4 md:p-5 print:break-inside-avoid",
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-heading text-lg leading-snug font-medium">{title}</h3>
          {description && <p className="text-sm text-muted-foreground">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Daftar berperingkat dengan bar tipis; nilai ditulis langsung di tiap baris. */
export function BarList({
  rows,
}: {
  rows: {
    key: string;
    label: string;
    title?: string;
    value: number;
    display: string;
    note?: string;
  }[];
}) {
  const max = Math.max(...rows.map((row) => row.value), 0);
  return (
    <ol className="space-y-3">
      {rows.map((row) => (
        <li key={row.key} className="space-y-1.5" title={row.title}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate">{row.label}</span>
            <span className="shrink-0 font-medium tabular">
              {row.display}
              {row.note && (
                <span className="ml-1.5 text-xs font-normal text-muted-foreground">{row.note}</span>
              )}
            </span>
          </div>
          <div className="h-1.5 rounded-sm bg-muted" aria-hidden>
            <div
              className="h-full rounded-sm bg-chart-1"
              style={{ width: `${max ? Math.max((row.value / max) * 100, 2) : 0}%` }}
            />
          </div>
        </li>
      ))}
    </ol>
  );
}

export function EmptyNote({ children }: { children: ReactNode }) {
  return (
    <p className="flex min-h-32 items-center justify-center rounded-md bg-muted px-4 text-center text-sm text-muted-foreground">
      {children}
    </p>
  );
}
