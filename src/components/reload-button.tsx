"use client";

import { Button } from "./ui/button";

export function ReloadButton() {
  return (
    <Button variant="outline" onClick={() => window.location.reload()}>
      Muat ulang halaman
    </Button>
  );
}
