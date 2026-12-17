import { cn } from "@/lib/utils";

/**
 * Segmented control bergaya TabsList shadcn: jalur abu, pilihan aktif putih berbayang tipis. Untuk
 * beberapa pilihan yang saling menggantikan. Tinggi 44px di HP/tablet, 36px mulai lg.
 */
export const segmentedGroup =
  "inline-flex w-fit max-w-full items-center gap-0.5 overflow-x-auto rounded-lg bg-muted p-[3px] text-muted-foreground scrollbar-none";

export function segmentedItem(selected: boolean, className?: string) {
  return cn(
    "inline-flex h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-md border border-transparent px-3 text-sm font-medium whitespace-nowrap transition-[color,box-shadow] focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none lg:h-[30px] lg:px-2.5 [&_svg]:size-4 [&_svg]:shrink-0",
    selected
      ? "bg-background text-foreground shadow-sm"
      : "text-muted-foreground hover:text-foreground",
    className,
  );
}

/** Deretan tombol lepas untuk saringan dengan banyak pilihan (kategori menu). */
export const pillGroup =
  "-mx-1 flex max-w-[calc(100%+0.5rem)] gap-2 overflow-x-auto px-1 py-1 scrollbar-none";

export function pillItem(selected: boolean, className?: string) {
  return cn(
    "inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-md border px-3.5 text-sm font-medium whitespace-nowrap shadow-xs transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none lg:h-8 lg:px-3",
    selected
      ? "border-primary bg-primary text-primary-foreground"
      : "bg-background text-foreground hover:bg-accent",
    className,
  );
}
