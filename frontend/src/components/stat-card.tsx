import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import {
  Card,
  CardAction,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

export type Tone = "green" | "blue" | "amber" | "violet" | "pink";

/* Warna hanya di garis ikon; kotaknya netral (gaya shadcn). */
const TONE_CLASS: Record<Tone, string> = {
  green: "text-success",
  blue: "text-info",
  amber: "text-warning",
  violet: "text-violet-600",
  pink: "text-birthday",
};

/** Ikon dalam kotak bergaris netral; tone hanya mewarnai ikonnya. */
export function IconBadge({
  icon: Icon,
  tone,
  className,
}: {
  icon: LucideIcon;
  tone: Tone;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex size-9 shrink-0 items-center justify-center rounded-lg border bg-background",
        TONE_CLASS[tone],
        className,
      )}
    >
      <Icon className="size-4" />
    </span>
  );
}

/**
 * Kartu angka gaya "SectionCards" shadcn: label kecil, angka besar, ikon redup di pojok, dan
 * keterangan di bawah. `tone` dipertahankan untuk kompatibilitas, tidak lagi mewarnai kartu.
 */
export function StatCard({
  label,
  value,
  icon: Icon,
  footer,
  title,
  className,
}: {
  label: string;
  value: ReactNode;
  icon: LucideIcon;
  tone?: Tone;
  footer?: ReactNode;
  /** Teks lengkap saat nilai terpotong. */
  title?: string;
  className?: string;
}) {
  return (
    <Card
      className={cn(
        "@container/card min-w-0 gap-3 py-5 shadow-xs print:gap-2 print:py-3.5 print:break-inside-avoid",
        className,
      )}
    >
      <CardHeader className="px-5 print:px-3.5">
        <CardDescription>{label}</CardDescription>
        <CardTitle
          className="truncate text-2xl font-semibold tabular @[250px]/card:text-3xl"
          title={title}
        >
          {value}
        </CardTitle>
        <CardAction>
          <Icon className="size-4 text-muted-foreground" aria-hidden />
        </CardAction>
      </CardHeader>
      {footer && (
        <CardFooter className="min-w-0 px-5 text-sm text-muted-foreground print:px-3.5">
          <div className="min-w-0">{footer}</div>
        </CardFooter>
      )}
    </Card>
  );
}
