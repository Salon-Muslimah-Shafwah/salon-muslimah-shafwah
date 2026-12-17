import { Printer } from "lucide-react";
import { PrintSheet, printSheet } from "@/components/print-sheet";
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
import type { Payroll } from "@/types/api";
import { PAYMENT_LABEL, type SalaryBreakdown } from "./salary";

interface SlipProps {
  nama: string;
  monthLabel: string;
  payroll: Payroll;
  breakdown: SalaryBreakdown;
  today: string;
}

function paymentText(payroll: Payroll) {
  if (!payroll.paidAt) return "Belum dibayar";
  const method = payroll.paymentMethod ? ` · ${PAYMENT_LABEL[payroll.paymentMethod]}` : "";
  return `Dibayar ${formatDate(payroll.paidAt)}${method}`;
}

/** Isi slip gaji; dipakai untuk pratinjau dan salinan cetak. */
function SlipSheet({
  nama,
  monthLabel,
  payroll,
  breakdown,
  today,
  className,
}: SlipProps & { className?: string }) {
  return (
    <article className={cn("space-y-4 text-sm text-foreground", className)}>
      <header className="space-y-0.5 border-b pb-3 text-center">
        <p className="text-base font-semibold tracking-wide">SLIP GAJI STYLIST</p>
        <p className="text-xs text-muted-foreground">Salon Muslimah Shafwah · Bojonggede</p>
      </header>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
        <div>
          <dt className="text-xs text-muted-foreground">Stylist</dt>
          <dd className="font-semibold">{nama}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Periode</dt>
          <dd className="font-semibold">{monthLabel}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Hari kerja</dt>
          <dd className="tabular">{breakdown.workDays} hari</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Status</dt>
          <dd>{paymentText(payroll)}</dd>
        </div>
      </dl>
      <table className="w-full">
        <tbody className="divide-y divide-dashed">
          {breakdown.earnings.map((line) => (
            <tr key={line.key}>
              <td className="py-1.5 pr-3">
                {line.label}
                {line.key === "harian" && line.detail && (
                  <span className="block text-xs text-muted-foreground tabular">{line.detail}</span>
                )}
              </td>
              <td className="py-1.5 text-right align-top tabular">{formatRupiah(line.amount)}</td>
            </tr>
          ))}
          {breakdown.deductions.map((line) => (
            <tr key={line.key}>
              <td className="py-1.5 pr-3">Potongan: {line.label}</td>
              <td className="py-1.5 text-right align-top tabular">−{formatRupiah(line.amount)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot className="border-t-2 border-foreground/70">
          <tr className="text-base font-semibold">
            <td className="pt-2 pr-3">Gaji diterima</td>
            <td className="pt-2 text-right tabular">{formatRupiah(breakdown.total)}</td>
          </tr>
        </tfoot>
      </table>
      <p className="text-xs text-muted-foreground">
        Komisi dihitung otomatis dari transaksi kasir dan dikunci saat rekap dibuat. Dicetak{" "}
        {formatDate(today)}.
      </p>
      <div className="grid grid-cols-2 gap-6 pt-4 text-center text-xs">
        {[
          { role: "Owner", name: " " },
          { role: "Stylist", name: nama },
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

/** Pratinjau slip gaji dengan tombol cetak (kertas A5 tegak). */
export function SalarySlip({
  open,
  onOpenChange,
  ...slip
}: SlipProps & { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Slip gaji {slip.nama}</DialogTitle>
          <DialogDescription>Periksa dulu, lalu cetak untuk ditandatangani.</DialogDescription>
        </DialogHeader>
        <SlipSheet {...slip} className="rounded-lg border bg-white p-4" />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Tutup
          </Button>
          <Button onClick={printSheet}>
            <Printer data-icon="inline-start" />
            Cetak
          </Button>
        </DialogFooter>
        {open && (
          <PrintSheet>
            <SlipSheet {...slip} />
          </PrintSheet>
        )}
      </DialogContent>
    </Dialog>
  );
}
