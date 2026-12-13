import { Toaster } from "@/components/ui/sonner";

/** Toast di tengah atas, supaya tidak menutupi nota pesanan dan tombol di kanan. */
export function AppToaster() {
  return <Toaster position="top-center" richColors />;
}
