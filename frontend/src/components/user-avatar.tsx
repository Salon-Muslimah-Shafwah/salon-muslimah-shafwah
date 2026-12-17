import { avatarTone, initials, type AvatarTone } from "@/lib/avatar";
import { cn } from "@/lib/utils";

/* Gaya AvatarFallback shadcn: satu warna netral untuk semua nama. */
const TONE_CLASS: Record<AvatarTone, string> = {
  green: "bg-muted text-foreground",
  blue: "bg-muted text-foreground",
  amber: "bg-muted text-foreground",
  violet: "bg-muted text-foreground",
};

const SIZE_CLASS = {
  sm: "size-8 text-xs",
  md: "size-9 text-sm",
  lg: "size-14 text-lg",
};

/** Lingkaran inisial. Dekoratif: nama selalu ditulis di sebelahnya. */
export function UserAvatar({
  name,
  size = "md",
  className,
}: {
  name: string;
  size?: keyof typeof SIZE_CLASS;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-medium select-none",
        TONE_CLASS[avatarTone(name)],
        SIZE_CLASS[size],
        className,
      )}
    >
      {initials(name) || "?"}
    </span>
  );
}
