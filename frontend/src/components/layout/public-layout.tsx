import type { ReactNode } from "react";
import { Link } from "react-router";
import { MessageCircle } from "lucide-react";
import { LeafShape, Wordmark } from "@/components/brand";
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
    <header className="sticky top-0 z-30 bg-background">
      <div className={`${publicWidth} flex h-[4.5rem] items-center justify-between gap-4`}>
        <Link to="/" aria-label="Beranda Salon Muslimah Shafwah" className="rounded-lg">
          <Wordmark />
        </Link>
        <nav aria-label="Bagian halaman" className="hidden items-center gap-1 lg:flex">
          {SECTIONS.map((section) => (
            <Link
              key={section.to}
              to={section.to}
              className="rounded-full px-4 py-2 text-[15px] font-medium transition-colors hover:bg-muted"
            >
              {section.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          {onAsk && (
            <Button variant="ghost" className="px-3 text-base" onClick={onAsk}>
              <MessageCircle className="size-5 sm:size-4" />
              <span className="max-sm:sr-only">Tanya</span>
            </Button>
          )}
          {action ?? (
            <Button className="h-11 px-5 text-base md:h-11" asChild>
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
    <footer className="relative overflow-hidden bg-primary-deep text-primary-foreground">
      <LeafShape className="-right-16 -bottom-28 size-80 rotate-12 text-primary/70" />
      <div className={`${publicWidth} relative py-12 md:py-16`}>
        <div className="flex flex-col gap-10 md:flex-row md:items-start md:justify-between">
          <div className="max-w-sm">
            <Wordmark inverse size="lg" />
            <p className="mt-5 text-on-primary">
              Salon khusus wanita di Bojonggede, Bogor. Melayani sejak 2009.
            </p>
          </div>
          <ul className="grid gap-1 text-base md:pr-40">
            {[...SECTIONS, { to: "/janji-temu", label: "Buat janji temu" }].map((item) => (
              <li key={item.to}>
                <Link
                  to={item.to}
                  className="inline-flex min-h-11 items-center underline-offset-4 hover:underline md:min-h-9"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <p className="mt-10 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-on-primary">
          <span>© 2026 Salon Muslimah Shafwah · Prototipe Capstone Asah</span>
          <Link
            to="/masuk"
            className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-primary-foreground"
          >
            Masuk kasir
          </Link>
        </p>
      </div>
    </footer>
  );
}
