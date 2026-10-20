import type { Metadata } from "next";
import Link from "next/link";
import { SiteNavigation } from "@/components/site-navigation";
import { SiteFooter } from "@/components/site-footer";
import "./globals.css";
export const metadata: Metadata = {
  title: { default: "Salon Muslimah Shafwah", template: "%s | Shafwah" },
  description: "Perawatan dan reservasi Salon Muslimah Shafwah.",
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>
        <a className="skip-link" href="#utama">
          Lewati navigasi
        </a>
        <header className="site-header">
          <div className="header-inner">
            <Link href="/" className="wordmark" aria-label="Shafwah, kembali ke beranda">
              Shafwah<span>Salon Muslimah</span>
            </Link>
            <SiteNavigation />
          </div>
        </header>
        <main id="utama">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
