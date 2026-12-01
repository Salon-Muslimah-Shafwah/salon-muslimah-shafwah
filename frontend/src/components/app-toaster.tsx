import { Toaster } from "@/components/ui/sonner";
import { breakpoints, useMediaQuery } from "@/hooks/use-media-query";

/** Toast kanan atas di tablet/laptop, tengah atas di HP (RESPONSIVE.md §2). */
export function AppToaster() {
  const tablet = useMediaQuery(breakpoints.md);
  return <Toaster position={tablet ? "top-right" : "top-center"} richColors />;
}
