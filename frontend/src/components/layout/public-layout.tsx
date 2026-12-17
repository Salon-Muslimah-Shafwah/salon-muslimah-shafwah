import type { ReactNode } from "react";
import { Link } from "react-router";
import { MessageCircle } from "lucide-react";
import { Wordmark } from "@/components/brand";
import { Button } from "@/components/ui/button";

/** Lebar isi semua halaman pelanggan. */
export const publicWidth = "mx-auto w-full max-w-[1160px] px-5 md:px-8";

const SECTIONS = [
  { to: "/#harga", label: "Layanan & harga" },
  { to: "/#cara", label: "Cara reservasi" },
  { to: "/#jam", label: "Jam reservasi" },
];

/** Bar atas halaman pelanggan. `action` mengganti tombol Reservasi (mis. di halaman formulir). */
export function PublicHeader({ onAsk, action }: { onAsk?: () => void; action?: ReactNode }) {
  return (
    <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <div className={`${publicWidth} flex h-16 items-center justify-between gap-4`}>
        <Link to="/" aria-label="Beranda Salon Muslimah Shafwah" className="rounded-lg">
          <Wordmark />
        </Link>
        <nav aria-label="Bagian halaman" className="hidden items-center gap-1 lg:flex">
          {SECTIONS.map((section) => (
            <Link
              key={section.to}
              to={section.to}
              className="rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              {section.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          {onAsk && (
            <Button variant="ghost" className="px-3" onClick={onAsk}>
              <MessageCircle className="size-5 sm:size-4" />
              <span className="max-sm:sr-only">Tanya</span>
            </Button>
          )}
          {action ?? (
            <Button asChild>
              <Link to="/janji-temu">Reservasi</Link>
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="border-t">
      <div className={`${publicWidth} py-10 md:py-12`}>
        <div className="flex flex-col gap-8 md:flex-row md:items-start md:justify-between">
          <div className="max-w-sm">
            <Wordmark />
            <p className="mt-4 text-sm text-muted-foreground">
              Salon khusus wanita di Bojonggede, Bogor. Melayani sejak 2009.
            </p>
          </div>
          <ul className="grid gap-1 text-sm md:pr-24">
            {[...SECTIONS, { to: "/janji-temu", label: "Buat janji temu" }].map((item) => (
              <li key={item.to}>
                <Link
                  to={item.to}
                  className="inline-flex min-h-11 items-center text-muted-foreground transition-colors hover:text-foreground md:min-h-8"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <p className="mt-10 text-sm text-muted-foreground">
          © 2026 Salon Muslimah Shafwah · Prototipe Capstone Asah
        </p>
      </div>
    </footer>
  );
}
