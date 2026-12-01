import { useState } from "react";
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
import type { Sale } from "@/types/api";
import type { CartState } from "./cart";
import { PaymentForm } from "./payment-form";
import { PaymentSuccess } from "./payment-success";
import { printReceipt } from "./receipt-preview";

type Phase = { name: "form" } | { name: "success"; sale: Sale; received: number | null };

/**
 * Alur pembayaran: form (metode bayar) → simpan POST /sales → sukses + struk.
 * Desktop/tablet: dialog. HP: sheet bawah, layar penuh untuk hasil sukses.
 */
export function PaymentDialog({
  open,
  cart,
  total,
  requestKey,
  cashier,
  onClose,
  onFinish,
}: {
  open: boolean;
  cart: CartState;
  total: number;
  requestKey: string;
  cashier: string;
  onClose: () => void;
  onFinish: () => void;
}) {
  const desktop = useMediaQuery(breakpoints.md);
  const [phase, setPhase] = useState<Phase>({ name: "form" });
  const [saving, setSaving] = useState(false);
  const success = phase.name === "success";

  function finish() {
    setPhase({ name: "form" });
    onFinish();
  }

  function handleOpenChange(next: boolean) {
    if (next || saving) return;
    // Transaksi yang sudah tersimpan tidak bisa "dibatalkan": tutup = transaksi baru.
    if (success) finish();
    else onClose();
  }

  const title = success ? "Transaksi berhasil" : "Pembayaran";
  const body = success ? (
    <PaymentSuccess
      sale={phase.sale}
      received={phase.received}
      cashier={cashier}
      onFinish={finish}
    />
  ) : (
    <PaymentForm
      cart={cart}
      total={total}
      requestKey={requestKey}
      onBack={onClose}
      onSavingChange={setSaving}
      onSaved={(sale, received) => {
        setPhase({ name: "success", sale, received });
        // "Simpan & Cetak Struk": buka dialog cetak setelah struk ter-render.
        window.setTimeout(printReceipt, 300);
      }}
    />
  );

  if (desktop)
    return (
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent
          showCloseButton={!saving}
          className={cn(
            "flex max-h-[92dvh] flex-col gap-0 p-0",
            success ? "sm:max-w-[880px]" : "sm:max-w-[560px]",
          )}
        >
          <DialogHeader className={cn("px-6 pt-5 pb-3", success && "sr-only")}>
            <DialogTitle className="text-lg">{title}</DialogTitle>
            <DialogDescription className="sr-only">
              {success ? "Ringkasan transaksi dan struk" : "Pilih metode dan simpan transaksi"}
            </DialogDescription>
          </DialogHeader>
          {success && <div className="h-6" aria-hidden />}
          {body}
        </DialogContent>
      </Dialog>
    );

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent
        side="bottom"
        showCloseButton={!saving}
        className={cn(
          "flex flex-col gap-0 p-0",
          success ? "rounded-none data-[side=bottom]:h-dvh" : "max-h-[92dvh] rounded-t-2xl",
        )}
      >
        {!success && <div aria-hidden className="mx-auto mt-2 h-1.5 w-10 rounded-full bg-border" />}
        <SheetHeader className={cn("px-4", success && "sr-only")}>
          <SheetTitle className="text-lg">{title}</SheetTitle>
          <SheetDescription className="sr-only">
            {success ? "Ringkasan transaksi dan struk" : "Pilih metode dan simpan transaksi"}
          </SheetDescription>
        </SheetHeader>
        {success && <div className="h-6" aria-hidden />}
        {body}
      </SheetContent>
    </Sheet>
  );
}
