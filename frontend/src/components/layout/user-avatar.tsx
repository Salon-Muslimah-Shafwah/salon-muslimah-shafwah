import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";

export function UserAvatar({ name, className }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-pink-soft text-sm font-semibold text-brand-pink-hover",
        className,
      )}
    >
      {initials(name) || "A"}
    </span>
  );
}
