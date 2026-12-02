import { avatarTone, initials, type AvatarTone } from "@/lib/avatar";
import { cn } from "@/lib/utils";

const TONE_CLASS: Record<AvatarTone, string> = {
  green: "bg-tone-green-soft text-tone-green",
  blue: "bg-tone-blue-soft text-tone-blue",
  amber: "bg-tone-amber-soft text-tone-amber",
  violet: "bg-tone-violet-soft text-tone-violet",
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
        "inline-flex shrink-0 items-center justify-center rounded-full font-semibold select-none",
        TONE_CLASS[avatarTone(name)],
        SIZE_CLASS[size],
        className,
      )}
    >
      {initials(name) || "?"}
    </span>
  );
}
