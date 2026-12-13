import { Component, type ReactNode } from "react";
import { CircleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Nama berkas JS berganti tiap deploy, jadi tab lama bisa gagal memuat halaman yang belum dibuka. */
export function isChunkError(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  return /dynamically imported module|Importing a module script failed|error loading dynamically/i.test(
    message,
  );
}

/**
 * Tanpa ini, satu galat render atau satu berkas yang gagal diunduh mengosongkan seluruh layar.
 * Beri `key` per halaman supaya pindah menu langsung keluar dari keadaan galat.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: unknown }> {
  state = { error: null as unknown };

  static getDerivedStateFromError(error: unknown) {
    return { error: error ?? new Error("Galat tidak dikenal") };
  }

  render() {
    if (!this.state.error) return this.props.children;
    const offline = isChunkError(this.state.error);
    return (
      <div
        role="alert"
        className="flex h-full min-h-80 flex-col items-center justify-center gap-4 p-6 text-center"
      >
        <CircleAlert className="size-8 text-destructive" aria-hidden />
        <div className="max-w-sm space-y-1">
          <p className="font-semibold">Halaman ini gagal dibuka</p>
          <p className="text-sm text-muted-foreground">
            {offline
              ? "Koneksi terputus atau aplikasi baru saja diperbarui. Muat ulang untuk melanjutkan."
              : "Ada galat di halaman ini. Muat ulang untuk mencoba lagi."}
          </p>
        </div>
        <Button onClick={() => window.location.reload()}>Muat ulang</Button>
      </div>
    );
  }
}
