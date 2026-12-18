import { cn } from "@/lib/utils";

/** Daun dengan tulang daun terpotong (evenodd). Sama dengan public/favicon.svg. */
export const LEAF_PATH = "M3 21C3 10 10 3 21 3c0 11-7 18-18 18z M6.3 18.4 15.9 8.6l.5.5-9.6 9.8z";

/** Logo kotak: daun putih di atas hijau Shafwah (satu-satunya tempat hijau di kerangka aplikasi). */
export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand text-white",
        className,
      )}
    >
      <svg viewBox="0 0 24 24" className="size-[55%]" fill="currentColor">
        <path d={LEAF_PATH} fillRule="evenodd" />
      </svg>
    </span>
  );
}

/** Logo teks: kotak daun + "Shafwah" dengan "Salon Muslimah" di bawahnya. */
export function Wordmark({
  className,
  inverse = false,
  size = "md",
}: {
  className?: string;
  /** Di atas latar gelap. */
  inverse?: boolean;
  size?: "md" | "lg";
}) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <BrandMark className={size === "lg" ? "size-11" : undefined} />
      <span className="grid leading-tight">
        <span
          className={cn(
            "font-semibold tracking-tight",
            size === "lg" ? "text-2xl" : "text-base",
            inverse ? "text-primary-foreground" : "text-foreground",
          )}
        >
          Shafwah
        </span>
        <span
          className={cn(
            "text-xs",
            inverse ? "text-primary-foreground/70" : "text-muted-foreground",
          )}
        >
          Salon Muslimah
        </span>
      </span>
    </span>
  );
}
