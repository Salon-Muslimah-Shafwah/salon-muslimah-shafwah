import type { Metadata } from "next";
import Link from "next/link";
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
          <Link href="/" className="wordmark">
            Shafwah<span>Salon Muslimah</span>
          </Link>
          <nav aria-label="Navigasi utama">
            <Link href="/layanan">Layanan</Link>
            <Link href="/reservasi">Reservasi</Link>
            <Link href="/akun">Akun saya</Link>
          </nav>
        </header>
        <main id="utama">{children}</main>
        <footer className="site-footer">
          <span>Salon Muslimah Shafwah · Perawatan khusus perempuan</span>
          <div>
            <Link href="/privasi">Privasi</Link>
            <Link href="/ketentuan">Ketentuan</Link>
          </div>
        </footer>
      </body>
    </html>
  );
}
