import { cn } from "@/lib/utils";

/**
 * Segmented control: wadah putih bergaris, pilihan aktif hijau lembut.
 * Tinggi 44px di HP/tablet, 32px (wadah 40px) mulai lg, sesuai target sentuh RESPONSIVE.md.
 */
export const segmentedGroup =
  "flex max-w-full gap-0.5 overflow-x-auto rounded-lg border bg-card p-1 shadow-xs scrollbar-none";

export function segmentedItem(selected: boolean, className?: string) {
  return cn(
    "inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-md px-3 text-sm font-medium whitespace-nowrap transition-[color,background-color,box-shadow] duration-150 lg:h-8",
    selected
      ? "bg-primary-soft font-semibold text-primary"
      : "text-muted-foreground hover:bg-muted hover:text-foreground",
    className,
  );
}
