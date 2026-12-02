import type { ReactNode } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { breakpoints, useMediaQuery } from "@/hooks/use-media-query";
import { cn } from "@/lib/utils";

/**
 * Dialog di tablet/laptop, bottom sheet di HP (RESPONSIVE.md §2).
 * `hideHeader` menyembunyikan judul secara visual (tetap dibaca screen reader)
 * untuk konten yang punya header sendiri.
 */
export function ResponsiveDialog({
  open,
  onOpenChange,
  title,
  description,
  hideHeader,
  className,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  hideHeader?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const desktop = useMediaQuery(breakpoints.md);
  if (desktop)
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className={cn("sm:max-w-md", className)}>
          <DialogHeader className={cn(hideHeader && "sr-only")}>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          {children}
        </DialogContent>
      </Dialog>
    );
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className={cn("max-h-[90dvh] gap-0 overflow-y-auto rounded-t-2xl pb-safe", className)}
      >
        <div aria-hidden className="mx-auto mt-2 h-1.5 w-10 shrink-0 rounded-full bg-border" />
        <SheetHeader className={cn(hideHeader && "sr-only")}>
          <SheetTitle className="text-lg">{title}</SheetTitle>
          <SheetDescription>{description}</SheetDescription>
        </SheetHeader>
        <div className="px-4 pb-4">{children}</div>
      </SheetContent>
    </Sheet>
  );
}
