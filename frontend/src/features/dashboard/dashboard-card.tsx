import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Kartu panel dashboard: judul, aksi opsional di kanan, isi bebas. */
export function DashboardCard({
  title,
  description,
  action,
  id,
  className,
  children,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  id?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-label={title}
      className={cn(
        "flex min-w-0 flex-col rounded-xl border bg-card shadow-card print:break-inside-avoid",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b px-4 py-3.5 md:px-5 print:py-2.5">
        <div className="min-w-0">
          <h3 className="text-base leading-snug font-semibold">{title}</h3>
          {description && <p className="text-xs text-muted-foreground">{description}</p>}
        </div>
        {action}
      </div>
      <div className="flex flex-1 flex-col gap-4 p-4 md:p-5 print:gap-3 print:p-4">{children}</div>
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
    <ol className="space-y-3 print:space-y-2">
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
          <div className="h-2 rounded-full bg-muted" aria-hidden>
            <div
              className="h-full rounded-full bg-chart-1"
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
    <p className="flex min-h-32 items-center justify-center rounded-lg bg-muted px-4 text-center text-sm text-muted-foreground">
      {children}
    </p>
  );
}
