import { createPortal } from "react-dom";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatDate, formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { CommissionCategory, CommissionStylist } from "@/types/api";
import { slipRows } from "./commission";

interface SlipProps {
  stylist: CommissionStylist;
  rows: CommissionCategory[];
  periodLabel: string;
  today: string;
}

/** Isi slip komisi; dipakai untuk pratinjau dan salinan cetak. */
function SlipSheet({
  stylist,
  rows,
  periodLabel,
  today,
  className,
}: SlipProps & { className?: string }) {
  return (
    <article className={cn("space-y-4 text-sm text-foreground", className)}>
      <header className="space-y-0.5 border-b pb-3 text-center">
        <p className="text-base font-bold tracking-wide">SLIP KOMISI STYLIST</p>
        <p className="text-xs text-muted-foreground">Salon Muslimah Shafwah · Bojonggede</p>
      </header>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
        <div>
          <dt className="text-xs text-muted-foreground">Stylist</dt>
          <dd className="font-semibold">{stylist.nama}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Periode</dt>
          <dd className="font-semibold tabular">{periodLabel}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Item dikerjakan</dt>
          <dd className="tabular">{stylist.item}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Omzet dikerjakan</dt>
          <dd className="tabular">{formatRupiah(stylist.omzet)}</dd>
        </div>
      </dl>
      <table className="w-full">
        <tbody className="divide-y divide-dashed">
          {slipRows(rows).map((row) => (
            <tr key={row.key}>
              <td className="py-1.5 pr-3">{row.label}</td>
              <td className="py-1.5 text-right tabular">{formatRupiah(row.komisi)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot className="border-t-2 border-foreground/70">
          <tr className="text-base font-bold">
            <td className="pt-2 pr-3">Total komisi</td>
            <td className="pt-2 text-right tabular">{formatRupiah(stylist.komisi)}</td>
          </tr>
        </tfoot>
      </table>
      <p className="text-xs text-muted-foreground">
        Dihitung otomatis dari transaksi kasir. Diskon voucher tidak mengurangi komisi. Dicetak{" "}
        {formatDate(today)}.
      </p>
      <div className="grid grid-cols-2 gap-6 pt-4 text-center text-xs">
        {[
          { role: "Owner", name: " " },
          { role: "Stylist", name: stylist.nama },
        ].map((sign) => (
          <div key={sign.role} className="space-y-12">
            <p className="text-muted-foreground">{sign.role}</p>
            <p className="border-t border-foreground/60 pt-1 font-medium">{sign.name}</p>
          </div>
        ))}
      </div>
    </article>
  );
}

/** Pratinjau slip komisi dengan tombol cetak (kertas A5 tegak). */
export function CommissionSlip({
  open,
  onOpenChange,
  ...slip
}: SlipProps & { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Slip komisi {slip.stylist.nama}</DialogTitle>
          <DialogDescription>Periksa dulu, lalu cetak untuk ditandatangani.</DialogDescription>
        </DialogHeader>
        <SlipSheet {...slip} className="rounded-lg border bg-white p-4" />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Tutup
          </Button>
          <Button onClick={() => void document.fonts.ready.then(() => window.print())}>
            <Printer data-icon="inline-start" />
            Cetak
          </Button>
        </DialogFooter>
        {open &&
          createPortal(
            <div className="print-slip" aria-hidden>
              <style>{"@media print { @page { size: A5 portrait; margin: 12mm; } }"}</style>
              <SlipSheet {...slip} />
            </div>,
            document.body,
          )}
      </DialogContent>
    </Dialog>
  );
}
