import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

/** Pratinjau struk di layar: kertas thermal 58mm dengan tepi bawah bergerigi. */
export function ReceiptPaper({ lines, className }: { lines: string[]; className?: string }) {
  return (
    <figure
      aria-label="Pratinjau struk"
      className={cn(
        "receipt-paper mx-auto w-fit bg-white px-3 pt-4 pb-6 text-foreground shadow-sm ring-1 ring-border",
        className,
      )}
    >
      <pre className="font-mono text-[10.5px] leading-[1.45] whitespace-pre">
        {lines.join("\n")}
      </pre>
    </figure>
  );
}

/** Tinggi satu baris struk saat dicetak: 7pt × 1,3 ≈ 3,21mm (lihat .print-receipt di index.css). */
const PRINT_LINE_MM = 3.21;
const PRINT_PADDING_MM = 12;

/**
 * Salinan struk khusus cetak. Dirender langsung di <body> supaya aturan
 * @media print di index.css bisa menyembunyikan seluruh aplikasi lainnya.
 * Tinggi kertas mengikuti panjang struk karena kertas thermal berupa gulungan.
 */
export function PrintReceipt({ lines }: { lines: string[] }) {
  const height = Math.ceil(lines.length * PRINT_LINE_MM + PRINT_PADDING_MM);
  return createPortal(
    <div className="print-receipt" aria-hidden>
      <style>{`@media print { @page { size: 58mm ${height}mm; margin: 0; } }`}</style>
      <pre>{lines.join("\n")}</pre>
    </div>,
    document.body,
  );
}

/** Buka dialog cetak browser setelah font struk siap. */
export function printReceipt() {
  void document.fonts.ready.then(() => window.print());
}
