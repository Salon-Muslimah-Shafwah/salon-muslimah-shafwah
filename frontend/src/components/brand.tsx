import { cn } from "@/lib/utils";

/** Logo resmi Shafwah, dengan dasar terang agar siluet hijau tetap terbaca. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <img
      src="/images/shafwah-logo.png"
      width={56}
      height={56}
      alt=""
      className={cn(
        "inline-block size-10 shrink-0 rounded-full bg-white object-contain",
        className,
      )}
    />
  );
}

/** Wordmark mendampingi logo ketika logo ditampilkan dalam ukuran kecil. */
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
      <BrandMark className={size === "lg" ? "size-14" : "size-11"} />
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
