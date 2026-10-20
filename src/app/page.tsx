import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, CalendarDays, MapPin } from "lucide-react";
import { getStorefront } from "@/server/services/storefront";
import { rupiah } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { ReloadButton } from "@/components/reload-button";
import { LandingMotion } from "@/components/landing-motion";
import { LandingIntro } from "@/components/landing-intro";

export const dynamic = "force-dynamic";

export default async function Home() {
  const content = await getStorefront().catch((error) => {
    console.error(
      "Informasi salon gagal dimuat:",
      error instanceof Error ? error.name : "UnknownError",
    );
    return null;
  });
  const days = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
  const time = (minute: number) =>
    `${String(Math.floor(minute / 60)).padStart(2, "0")}.${String(minute % 60).padStart(2, "0")}`;

  return (
    <LandingMotion>
      <LandingIntro />
      <section className="hero" aria-labelledby="hero-heading">
        <div className="hero-content">
          <p className="overline hero-eyebrow">
            <span aria-hidden="true" />
            Salon & perawatan khusus perempuan
          </p>
          <h1 id="hero-heading">
            Saatnya
            <br />
            merawat
            <br />
            <em>dirimu.</em>
          </h1>
          <p className="hero-copy">
            Rambut, wajah, hingga tubuh. Temukan perawatan pilihanmu dan nikmati waktu untuk diri
            sendiri di Shafwah.
          </p>
          <div className="hero-actions">
            <Button asChild>
              <Link href="/reservasi">
                Pilih jadwal perawatan <ArrowRight size={18} aria-hidden="true" />
              </Link>
            </Button>
            <Link className="text-link" href="/layanan">
              Lihat menu & harga
            </Link>
          </div>
          <div className="hero-details">
            <span>
              <CalendarDays size={17} aria-hidden="true" />
              Jadwal pilihanmu
            </span>
            <span>Pembayaran di salon</span>
          </div>
        </div>
        <figure className="hero-visual">
          <div className="hero-image">
            <Image
              src="/images/shafwah-treatment.png"
              alt="Ilustrasi terapis perempuan berhijab memberikan perawatan wajah kepada pelanggan."
              fill
              preload
              sizes="(max-width: 759px) 100vw, (max-width: 1280px) 50vw, 640px"
            />
          </div>
          <figcaption>
            <span>
              <small>WAKTU UNTUK DIRI</small>Sedikit jeda.
              <br />
              <em>Banyak rasa nyaman.</em>
            </span>
            <Link href="/layanan" aria-label="Lihat menu perawatan" className="photo-menu-link">
              <ArrowUpRight size={26} aria-hidden="true" />
            </Link>
          </figcaption>
          <span className="photo-credit">Ilustrasi perawatan</span>
        </figure>
      </section>
      <div className="care-note">
        <span>Waktu untukmu, sepenuhnya.</span>
        <p>Salon khusus perempuan. Pilih perawatan, atur jadwal, lalu nikmati kunjunganmu.</p>
        <Link href="/#kunjungan" className="text-link">
          Tentang kunjungan
        </Link>
      </div>
      {!!content?.categories.length && (
        <section className="category-section section" aria-labelledby="category-heading">
          <div className="category-heading" data-reveal>
            <h2 id="category-heading">Hari ini, mau merawat apa?</h2>
            <p>Temukan perawatan sesuai kebutuhanmu.</p>
          </div>
          <div className="category-grid">
            {content.categories.map((category, index) => (
              <Link
                href={`/layanan?kategori=${category.id}`}
                className="category-tile"
                key={category.id}
              >
                <span className="category-number" aria-hidden="true">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <h3>{category.name}</h3>
                <div>
                  <span>{category._count.services} perawatan</span>
                  <span className="category-arrow">
                    <ArrowUpRight size={23} aria-hidden="true" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
      <section className="section treatments-section" aria-labelledby="treatments-heading">
        <div className="treatments-intro" data-reveal>
          <p className="overline">Menu perawatan</p>
          <h2 id="treatments-heading">
            Apa yang
            <br />
            kamu
            <br />
            <em>butuhkan?</em>
          </h2>
          <p>Rawat rambut, segarkan wajah, atau beri tubuh waktu beristirahat. Mulai dari sini.</p>
          <Link className="text-link" href="/layanan">
            Lihat semua perawatan <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </div>
        {!content ? (
          <div className="notice" role="alert">
            <h3>Menu perawatan belum dapat dimuat.</h3>
            <p>Muat ulang untuk melihat harga dan layanan yang tersedia.</p>
            <ReloadButton />
          </div>
        ) : (
          <div className="treatment-list">
            {content.services.map((service, index) => (
              <Link
                className="treatment-row"
                href={`/reservasi?serviceId=${service.id}`}
                key={service.id}
              >
                <span className="chapter" aria-hidden="true">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div>
                  <small>{service.category.name}</small>
                  <h3>{service.name}</h3>
                  <p>{service.description}</p>
                </div>
                <div className="price">
                  <strong>{rupiah(service.price)}</strong>
                  <span>{service.duration} menit</span>
                  <span className="treatment-action">
                    Pilih <ArrowRight size={16} aria-hidden="true" />
                  </span>
                </div>
              </Link>
            ))}
            {!content.services.length && (
              <p className="empty-state">
                Menu perawatan sedang disiapkan. Silakan kunjungi kembali nanti.
              </p>
            )}
          </div>
        )}
      </section>
      <section className="booking-guide" id="kunjungan" aria-labelledby="guide-heading">
        <div className="booking-guide-inner">
          <div data-reveal>
            <p className="overline">Sebelum berkunjung</p>
            <h2 id="guide-heading">
              Sisihkan waktunya.
              <br />
              Kami siapkan perawatannya.
            </h2>
            <p>Pilih perawatan hari ini. Datang pada waktu yang nyaman untukmu.</p>
            <Button asChild variant="outline">
              <Link href="/reservasi">Buat reservasi</Link>
            </Button>
          </div>
          <ol>
            <li>
              <span>01</span>
              <div>
                <h3>Pilih perawatan</h3>
                <p>
                  Harga dan durasi tersedia di menu. Kamu bisa menggabungkan beberapa perawatan.
                </p>
              </div>
            </li>
            <li>
              <span>02</span>
              <div>
                <h3>Masuk ke akunmu</h3>
                <p>Buat akun jika ini kunjungan pertama. Pilihan perawatan tetap tersimpan.</p>
              </div>
            </li>
            <li>
              <span>03</span>
              <div>
                <h3>Tentukan jadwal & terapis</h3>
                <p>Pilih waktu yang tersedia dan terapis, atau biarkan kami memilihkannya.</p>
              </div>
            </li>
            <li>
              <span>04</span>
              <div>
                <h3>Konfirmasi, lalu datang</h3>
                <p>Jadwal tersimpan di akunmu. Pembayaran dilakukan setelah perawatan, di salon.</p>
              </div>
            </li>
          </ol>
        </div>
      </section>
      {content && (
        <section className="contact section" id="kontak" aria-labelledby="contact-heading">
          <div>
            <p className="overline">Kunjungi Shafwah</p>
            <h2 id="contact-heading">
              Kami tunggu
              <br />
              kedatanganmu.
            </h2>
            <p className="contact-address">
              <MapPin size={20} aria-hidden="true" />
              {content.settings.address ||
                "Hubungi pengelola salon untuk informasi lokasi kunjungan."}
            </p>
            {content.settings.whatsapp && (
              <Button asChild variant="outline">
                <a
                  href={`https://wa.me/${content.settings.whatsapp}?text=${encodeURIComponent("Assalamu'alaikum, saya ingin bertanya tentang perawatan di Shafwah.")}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Tanya melalui WhatsApp
                </a>
              </Button>
            )}
            <p className="small muted">
              Perubahan atau pembatalan melalui akun tersedia hingga{" "}
              {content.settings.cancellationHours} jam sebelum jadwal.
            </p>
            <Link className="text-link" href="/ketentuan">
              Baca ketentuan reservasi
            </Link>
          </div>
          <div className="hours" data-reveal>
            <p className="overline">Rencanakan harimu</p>
            <h3>
              Jam pelayanan <span>WIB</span>
            </h3>
            {content.hours.map((hour) => (
              <div key={hour.weekday}>
                <span>{days[hour.weekday]}</span>
                <span>{hour.closed ? "Tutup" : `${time(hour.opens)} – ${time(hour.closes)}`}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </LandingMotion>
  );
}
