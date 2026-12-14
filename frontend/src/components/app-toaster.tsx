import { Toaster } from "@/components/ui/sonner";

/**
 * Toast di tengah atas, setinggi bilah atas: tidak menutupi nota pesanan, tombol di kanan, atau
 * pilihan pelanggan di Kasir.
 */
export function AppToaster() {
  return <Toaster position="top-center" offset={{ top: 8 }} mobileOffset={{ top: 8 }} richColors />;
}
