import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { MapPin, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import salon from "@/salon.json";

/** Lebar isi semua halaman pelanggan. */
export const publicWidth = "mx-auto w-full max-w-[1220px] px-4 sm:px-6 lg:px-10";

const SECTIONS = [
  { to: "/layanan", label: "Layanan & harga" },
  { to: "/#cara", label: "Cara reservasi" },
  { to: "/#jam", label: "Jam reservasi" },
];

/** Bar atas halaman pelanggan. `action` mengganti tombol Reservasi (mis. di halaman formulir). */
export function PublicHeader({
  onAsk,
  action,
  blendWithHero = false,
}: {
  onAsk?: () => void;
  action?: ReactNode;
  blendWithHero?: boolean;
}) {
  const [scrolled, setScrolled] = useState(() => window.scrollY > 12);
  useEffect(() => {
    if (!blendWithHero) return;
    function update() {
      setScrolled(window.scrollY > 12);
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [blendWithHero]);
  const transparent = blendWithHero && !scrolled;

  return (
    <header
      className={cn(
        "sticky top-0 z-30 border-b transition-colors duration-200",
        transparent ? "border-transparent bg-transparent text-white" : "bg-white text-foreground",
      )}
    >
      <div
        className={`${publicWidth} flex h-[72px] items-center justify-between gap-2 sm:h-20 sm:gap-4`}
      >
        <Link
          to="/"
          aria-label="Beranda Salon Muslimah Shafwah"
          className="my-2 shrink-0 rounded-lg"
        >
          <img
            src="/images/shafwah-logo.png"
            width={64}
            height={64}
            alt=""
            className={cn(
              "size-14 object-contain sm:size-16",
              transparent && "brightness-0 invert",
            )}
          />
        </Link>
        <nav aria-label="Bagian halaman" className="hidden items-center gap-1 lg:flex">
          {SECTIONS.map((section) => (
            <Link
              key={section.to}
              to={section.to}
              className={cn(
                "rounded-md px-3 py-2 text-sm transition-colors",
                transparent
                  ? "text-white/85 hover:text-white"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {section.label}
            </Link>
          ))}
        </nav>
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          {onAsk && (
            <Button
              variant="ghost"
              className={cn(
                "px-2 sm:px-3",
                transparent && "text-white hover:bg-white/10 hover:text-white",
              )}
              onClick={onAsk}
            >
              <MessageCircle className="size-5 sm:size-4" />
              <span className="max-sm:sr-only">Tanya</span>
            </Button>
          )}
          {action ?? (
            <Button
              asChild
              className={cn(transparent && "bg-white text-[#164b32] hover:bg-[#e8ede3]")}
            >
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
    <footer className="relative isolate overflow-hidden bg-[#164b32] text-[#fffdf9]">
      <img
        src="/images/shafwah-logo.png"
        width={512}
        height={512}
        alt=""
        aria-hidden="true"
        className="public-emblem-watermark pointer-events-none absolute -right-16 -bottom-24 -z-10 size-72 opacity-[0.07] md:-right-24 md:-bottom-40 md:size-[31rem]"
      />
      <div className={`${publicWidth} pt-11 pb-6 md:pt-14`}>
        <div className="grid gap-9 md:grid-cols-[minmax(0,1.4fr)_minmax(0,0.85fr)_minmax(0,1fr)] md:gap-12">
          <div>
            <Link
              to="/"
              aria-label="Beranda Salon Muslimah Shafwah"
              className="inline-flex items-center gap-3.5"
            >
              <img
                src="/images/shafwah-logo.png"
                width={64}
                height={64}
                alt=""
                className="size-16 shrink-0 brightness-0 invert"
              />
              <span className="public-heading max-w-[15ch] text-2xl leading-tight">
                Salon Muslimah Shafwah
              </span>
            </Link>
            <p className="mt-4 max-w-[34ch] text-sm leading-relaxed text-white/75">
              Salon khusus wanita di Bojonggede, Bogor. Melayani sejak 2009.
            </p>
            <address className="mt-4 max-w-[34ch] text-sm leading-relaxed text-white/75 not-italic">
              {salon.street}, {salon.locality}, {salon.regency}, {salon.region} {salon.postalCode}
            </address>
            <ul className="mt-2 text-sm">
              <li>
                <a
                  href={salon.mapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-11 items-center gap-2 text-white/80 transition-colors hover:text-white md:min-h-8"
                >
                  <MapPin aria-hidden className="size-4" />
                  Buka di Google Maps
                </a>
              </li>
              <li>
                <a
                  href={`https://wa.me/${salon.phone.slice(1)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-11 items-center gap-2 text-white/80 transition-colors hover:text-white md:min-h-8"
                >
                  <MessageCircle aria-hidden className="size-4" />
                  WhatsApp {salon.phoneLabel}
                </a>
              </li>
            </ul>
          </div>
          <nav aria-label="Informasi salon">
            <p className="mb-3 text-sm font-semibold text-white">Informasi salon</p>
            <ul className="space-y-0.5 text-sm">
              {SECTIONS.map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className="inline-flex min-h-11 items-center text-white/80 transition-colors hover:text-white md:min-h-8"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div>
            <p className="text-sm font-semibold text-white">Reservasi perawatan</p>
            <p className="mt-3 max-w-[30ch] text-sm leading-relaxed text-white/75">
              Pilih jadwal kunjungan yang tersedia.
            </p>
            <Button
              asChild
              className="mt-4 min-h-11 bg-[#fffdf9] px-5 text-[#164b32] hover:bg-[#e8ede3]"
            >
              <Link to="/janji-temu">Buat janji temu</Link>
            </Button>
          </div>
        </div>
        <p className="mt-10 border-t border-white/20 pt-5 text-sm text-white/70">
          © 2026 Salon Muslimah Shafwah
        </p>
      </div>
    </footer>
  );
}
