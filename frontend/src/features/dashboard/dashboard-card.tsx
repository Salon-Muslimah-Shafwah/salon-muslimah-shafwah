import type { ReactNode } from "react";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader } from "@/components/ui/empty";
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
    <Card
      id={id}
      role="region"
      aria-label={title}
      className={cn(
        "min-w-0 gap-4 py-4 shadow-xs md:gap-5 md:py-5 print:break-inside-avoid print:gap-3 print:py-3",
        className,
      )}
    >
      <CardHeader className="px-4 md:px-5">
        <CardTitle role="heading" aria-level={3} className="text-lg leading-snug">
          {title}
        </CardTitle>
        {description && <CardDescription className="text-xs">{description}</CardDescription>}
        {action && <CardAction className="row-span-2 self-center">{action}</CardAction>}
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-4 px-4 md:px-5 print:gap-3 print:px-4">
        {children}
      </CardContent>
    </Card>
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
    <Empty className="min-h-32 gap-0 rounded-lg border border-dashed p-4 md:p-6">
      <EmptyHeader>
        <EmptyDescription>{children}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}
