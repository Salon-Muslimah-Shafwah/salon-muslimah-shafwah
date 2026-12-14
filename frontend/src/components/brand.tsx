import { cn } from "@/lib/utils";

/** Daun dengan tulang daun terpotong (evenodd). Sama dengan public/favicon.svg. */
export const LEAF_PATH = "M3 21C3 10 10 3 21 3c0 11-7 18-18 18z M6.3 18.4 15.9 8.6l.5.5-9.6 9.8z";

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={cn("size-7 shrink-0 text-primary", className)}
      fill="currentColor"
      aria-hidden
    >
      <path d={LEAF_PATH} fillRule="evenodd" />
    </svg>
  );
}

/**
 * Siluet daun besar sebagai hiasan panel, dipotong tepi induknya (induk perlu `relative` dan
 * `overflow-hidden`). Warna dan posisinya lewat className.
 */
export function LeafShape({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={cn("pointer-events-none absolute print:hidden", className)}
      fill="currentColor"
      aria-hidden
    >
      <path d={LEAF_PATH} fillRule="evenodd" />
    </svg>
  );
}

/** Logo teks: daun + "Shafwah" (Fraunces) dengan "Salon Muslimah" di bawahnya. */
export function Wordmark({
  className,
  inverse = false,
  size = "md",
}: {
  className?: string;
  /** Di atas panel hijau. */
  inverse?: boolean;
  size?: "md" | "lg";
}) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <BrandMark
        className={cn(size === "lg" ? "size-10" : "size-7", inverse && "text-primary-foreground")}
      />
      <span className="leading-none">
        <span
          className={cn(
            "block font-brand font-semibold",
            size === "lg" ? "text-4xl" : "text-[22px]",
            inverse ? "text-primary-foreground" : "text-foreground",
          )}
        >
          Shafwah
        </span>
        <span
          className={cn(
            "mt-1 block text-xs",
            inverse ? "text-primary-foreground/85" : "text-muted-foreground",
          )}
        >
          Salon Muslimah
        </span>
      </span>
    </span>
  );
}
