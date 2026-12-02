import type { ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * Salinan cetak di luar dialog: dipasang ke `body` agar CSS cetak (`.print-slip` di index.css)
 * menyembunyikan seluruh aplikasi dan hanya mencetak lembar ini. Render hanya selama dialog terbuka.
 */
export function PrintSheet({
  size = "A5 portrait",
  children,
}: {
  size?: string;
  children: ReactNode;
}) {
  return createPortal(
    <div className="print-slip" aria-hidden>
      <style>{`@media print { @page { size: ${size}; margin: 12mm; } }`}</style>
      {children}
    </div>,
    document.body,
  );
}

/** Tunggu font termuat agar angka tabular tidak bergeser, lalu buka dialog cetak. */
export function printSheet() {
  void document.fonts.ready.then(() => window.print());
}
