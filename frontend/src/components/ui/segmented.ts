import { cn } from "@/lib/utils";

/**
 * Segmented control: jalur hijau pucat berbentuk pil, pilihan aktif hijau penuh. Untuk beberapa
 * pilihan yang saling menggantikan. Tinggi 44px di HP/tablet, 32px (wadah 40px) mulai lg.
 */
export const segmentedGroup =
  "flex w-fit max-w-full gap-0.5 overflow-x-auto rounded-full bg-muted p-1 scrollbar-none";

export function segmentedItem(selected: boolean, className?: string) {
  return cn(
    "inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-medium whitespace-nowrap transition-colors duration-150 lg:h-8 lg:px-3.5",
    selected
      ? "bg-primary font-semibold text-primary-foreground"
      : "text-muted-foreground hover:bg-card hover:text-foreground",
    className,
  );
}

/** Deretan pil lepas untuk saringan dengan banyak pilihan (kategori menu). */
export const pillGroup =
  "-mx-1 flex max-w-[calc(100%+0.5rem)] gap-2 overflow-x-auto px-1 py-1 scrollbar-none";

export function pillItem(selected: boolean, className?: string) {
  return cn(
    "inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-full border px-4 text-sm font-medium whitespace-nowrap transition-colors duration-150 lg:h-9",
    selected
      ? "border-primary bg-primary font-semibold text-primary-foreground"
      : "bg-card text-foreground hover:border-primary/60",
    className,
  );
}
