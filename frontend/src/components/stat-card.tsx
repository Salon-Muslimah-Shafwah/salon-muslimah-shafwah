import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type Tone = "green" | "blue" | "amber" | "violet" | "pink";

const TONE_CLASS: Record<Tone, string> = {
  green: "bg-tone-green-soft text-tone-green",
  blue: "bg-tone-blue-soft text-tone-blue",
  amber: "bg-tone-amber-soft text-tone-amber",
  violet: "bg-tone-violet-soft text-tone-violet",
  pink: "bg-tone-pink-soft text-tone-pink",
};

/** Ikon dalam kotak membulat berwarna lembut (tone). */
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
        "inline-flex size-10 shrink-0 items-center justify-center rounded-xl",
        TONE_CLASS[tone],
        className,
      )}
    >
      <Icon className="size-5" />
    </span>
  );
}

/** Kartu angka: label, ikon ber-tone, nilai besar, dan keterangan di bawah. */
export function StatCard({
  label,
  value,
  icon,
  tone,
  footer,
  title,
  className,
}: {
  label: string;
  value: ReactNode;
  icon: LucideIcon;
  tone: Tone;
  footer?: ReactNode;
  /** Teks lengkap saat nilai terpotong. */
  title?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-3 rounded-xl border bg-card p-4 shadow-card md:p-5 print:gap-2 print:p-3.5 print:break-inside-avoid",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="pt-0.5 text-sm font-medium text-muted-foreground">{label}</span>
        <IconBadge icon={icon} tone={tone} />
      </div>
      <span
        className="-mt-2 truncate font-heading text-2xl leading-tight font-bold tabular md:text-[1.875rem]"
        title={title}
      >
        {value}
      </span>
      {footer && <div className="min-w-0 text-xs text-muted-foreground">{footer}</div>}
    </div>
  );
}
