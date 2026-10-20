"use client";
import { Button } from "./ui/button";
export function PrintButton() {
  return (
    <Button className="no-print" onClick={() => window.print()}>
      Cetak invoice
    </Button>
  );
}
