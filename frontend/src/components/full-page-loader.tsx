import { LoaderCircle } from "lucide-react";

export function FullPageLoader({ label = "Memuat…" }: { label?: string }) {
  return (
    <div
      role="status"
      className="flex min-h-dvh items-center justify-center gap-3 text-muted-foreground"
    >
      <LoaderCircle className="size-5 animate-spin text-primary" aria-hidden />
      <span>{label}</span>
    </div>
  );
}
