import { useState, type FormEvent, type ReactNode } from "react";
import { CircleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { breakpoints, useMediaQuery } from "@/hooks/use-media-query";
import { formatRupiah } from "@/lib/format";
import type { Id, Staff } from "@/types/api";
import { MoneyInput } from "./money-input";
import { priceError, priceLabel, type MenuItem } from "./pricing";
import { PriceOptions } from "./price-options";
import { StaffChips } from "./staff-select";

/** Dialog di tablet/laptop, bottom sheet di HP (RESPONSIVE.md §2). */
function ResponsiveDialog({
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
  if (desktop)
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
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
        className="max-h-[90dvh] gap-0 overflow-y-auto rounded-t-2xl pb-safe"
      >
        <div aria-hidden className="mx-auto mt-2 h-1.5 w-10 rounded-full bg-border" />
        <SheetHeader>
          <SheetTitle className="text-lg">{title}</SheetTitle>
          <SheetDescription>{description}</SheetDescription>
        </SheetHeader>
        <div className="px-4 pb-4">{children}</div>
      </SheetContent>
    </Sheet>
  );
}

/** Pilih harga (Pilihan/Rentang) dan stylist sebelum menu masuk pesanan. */
export function PriceDialog({
  item,
  staff,
  onClose,
  onConfirm,
}: {
  item: MenuItem | null;
  staff: Staff[];
  onClose: () => void;
  onConfirm: (price: number, staffId: Id | null) => void;
}) {
  return (
    <ResponsiveDialog
      open={item !== null}
      onOpenChange={(open) => !open && onClose()}
      title={item?.title ?? ""}
      description={
        item ? `${item.priceType === "Range" ? "Rentang" : "Pilihan"} ${priceLabel(item)}` : ""
      }
    >
      {item && <PriceForm key={item.key} item={item} staff={staff} onConfirm={onConfirm} />}
    </ResponsiveDialog>
  );
}

function PriceForm({
  item,
  staff,
  onConfirm,
}: {
  item: MenuItem;
  staff: Staff[];
  onConfirm: (price: number, staffId: Id | null) => void;
}) {
  const [price, setPrice] = useState<number | null>(null);
  const [staffId, setStaffId] = useState<Id | null>(null);
  const [touched, setTouched] = useState(false);
  const error = priceError(item, price);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTouched(true);
    if (error || price === null) return;
    onConfirm(price, staffId);
  }

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      {item.priceType === "Range" ? (
        <div className="space-y-2">
          <Label htmlFor="price-amount">Nominal</Label>
          <MoneyInput
            id="price-amount"
            autoFocus
            className="h-14 text-xl font-semibold md:h-14 md:text-xl"
            value={price}
            onValueChange={setPrice}
            onBlur={() => setTouched(true)}
            aria-invalid={(touched && !!error) || undefined}
            aria-describedby="price-help"
          />
          <p
            id="price-help"
            className={
              touched && error
                ? "flex items-center gap-1.5 text-sm text-destructive"
                : "text-sm text-muted-foreground"
            }
          >
            {touched && error ? (
              <>
                <CircleAlert className="size-4" aria-hidden />
                {error}
              </>
            ) : (
              `Isi nominal antara ${priceLabel(item)}.`
            )}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          <p className="text-sm font-medium">Harga</p>
          <PriceOptions item={item} value={price} onChange={setPrice} size="lg" />
          {touched && error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </div>
      )}

      <div className="space-y-2">
        <p className="text-sm font-medium">
          Stylist <span className="font-normal text-muted-foreground">(bisa dipilih nanti)</span>
        </p>
        <StaffChips staff={staff} value={staffId} onChange={setStaffId} />
      </div>

      <Button type="submit" size="pos" className="w-full">
        Tambah ke Pesanan{price !== null && !error ? ` · ${formatRupiah(price)}` : ""}
      </Button>
    </form>
  );
}
