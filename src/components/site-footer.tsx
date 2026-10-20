import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="footer-invitation">
        <div className="footer-invitation-inner">
          <div>
            <p className="overline">Beri ruang untuk dirimu</p>
            <h2>
              Jadwal padat?
              <br />
              <em>Sisakan waktu untukmu.</em>
            </h2>
          </div>
          <Link href="/reservasi" className="footer-booking">
            <span>Pilih jadwal perawatan</span>
            <span className="footer-booking-arrow">
              <ArrowUpRight size={22} aria-hidden="true" />
            </span>
          </Link>
        </div>
      </div>
      <div className="footer-body">
        <div className="footer-information">
          <div className="footer-intro">
            <p className="overline">Salon Muslimah Shafwah</p>
            <p>
              Perawatan yang kamu pilih.
              <br />
              Waktu yang kamu nikmati.
              <br />
              <em>Ruang untuk jadi diri sendiri.</em>
            </p>
            <span className="footer-audience">Didedikasikan untuk perempuan.</span>
          </div>
          <nav aria-label="Jelajahi Shafwah" className="footer-navigation">
            <h3>Jelajahi</h3>
            <Link href="/">Beranda</Link>
            <Link href="/layanan">Menu & harga perawatan</Link>
            <Link href="/#kunjungan">Panduan kunjungan</Link>
            <Link href="/akun">Akun & jadwal saya</Link>
          </nav>
          <div className="footer-visit">
            <h3>Rencanakan kunjungan</h3>
            <p>Temukan waktu yang pas dan lihat informasi salon sebelum datang.</p>
            <Link href="/#kontak">
              Lokasi & jam pelayanan <ArrowUpRight size={18} aria-hidden="true" />
            </Link>
            <Link href="/reservasi">
              Buat reservasi <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </div>
        </div>
        <Link className="footer-signature" href="/" aria-label="Shafwah, kembali ke beranda">
          Shafwah<span aria-hidden="true">.</span>
        </Link>
        <div className="footer-bottom">
          <p>© {new Date().getFullYear()} Salon Muslimah Shafwah</p>
          <nav aria-label="Kebijakan salon">
            <Link href="/privasi">Privasi</Link>
            <Link href="/ketentuan">Ketentuan reservasi</Link>
          </nav>
          <a href="#utama" className="footer-top">
            Kembali ke atas <span aria-hidden="true">↑</span>
          </a>
        </div>
      </div>
    </footer>
  );
}
