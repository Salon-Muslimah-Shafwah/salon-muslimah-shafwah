import type { ReactNode } from "react";
import { CircleAlert, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { breakpoints, useMediaQuery } from "@/hooks/use-media-query";
import { cn } from "@/lib/utils";
import { Checkbox } from "@/components/ui/checkbox";
import { Alert, AlertDescription } from "@/components/ui/alert";

/** Drawer kanan 440px di tablet/laptop, layar penuh di HP (pola form Member, RESPONSIVE.md §2). */
export function FormSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  children: ReactNode;
}) {
  const desktop = useMediaQuery(breakpoints.md);
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={desktop ? "right" : "bottom"}
        className={cn(
          "flex flex-col gap-0 p-0",
          desktop
            ? "data-[side=right]:w-[min(440px,100vw)] data-[side=right]:sm:max-w-none"
            : "rounded-none data-[side=bottom]:h-dvh",
        )}
      >
        <SheetHeader className="border-b px-5 py-4">
          <SheetTitle className="text-lg">{title}</SheetTitle>
          <SheetDescription>{description}</SheetDescription>
        </SheetHeader>
        {open && children}
      </SheetContent>
    </Sheet>
  );
}

export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="flex items-center gap-1.5 text-sm text-destructive">
      <CircleAlert className="size-4 shrink-0" aria-hidden />
      {message}
    </p>
  );
}

export function FormFailure({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <Alert variant="destructive" role="alert">
      <CircleAlert aria-hidden />
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  );
}

/** Kotak centang besar dengan keterangan, seperti persetujuan di form Member. */
export function CheckboxCard({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  hint: string;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-md border bg-card px-4 py-3 transition-colors has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-accent">
      <Checkbox
        className="mt-0.5"
        checked={checked}
        onCheckedChange={(next) => onChange(next === true)}
      />
      <span className="text-sm leading-snug">
        <span className="block font-medium">{label}</span>
        <span className="block text-muted-foreground">{hint}</span>
      </span>
    </label>
  );
}

export function FormFooter({
  saving,
  submitLabel,
  onCancel,
}: {
  saving: boolean;
  submitLabel: string;
  onCancel: () => void;
}) {
  return (
    <div className="flex shrink-0 gap-2 border-t bg-card px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <Button type="button" variant="outline" size="pos" disabled={saving} onClick={onCancel}>
        Batal
      </Button>
      <Button type="submit" size="pos" className="flex-1" disabled={saving}>
        {saving ? (
          <>
            <LoaderCircle className="animate-spin" aria-hidden />
            Menyimpan…
          </>
        ) : (
          submitLabel
        )}
      </Button>
    </div>
  );
}
