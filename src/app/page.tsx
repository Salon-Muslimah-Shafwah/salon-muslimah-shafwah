import Link from "next/link";
import { db } from "@/server/db";
import { rupiah } from "@/lib/format";
import { Button } from "@/components/ui/button";
export const dynamic = "force-dynamic";
export default async function Home() {
  const [services, settings, hours] = await Promise.all([
    db.service.findMany({
      where: { active: true },
      take: 4,
      orderBy: { name: "asc" },
      include: { category: true },
    }),
    db.businessSettings.findUniqueOrThrow({ where: { id: 1 } }),
    db.businessHours.findMany({ orderBy: { weekday: "asc" } }),
  ]);
  const days = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
  const time = (n: number) =>
    `${String(Math.floor(n / 60)).padStart(2, "0")}.${String(n % 60).padStart(2, "0")}`;
  return (
    <>
      {settings.demoMode && (
        <p className="demo-notice">
          Lingkungan pengembangan. Layanan, harga, akun, dan transaksi merupakan data contoh.
        </p>
      )}
      <section className="hero">
        <div>
          <p className="overline">Ruang perawatan khusus perempuan</p>
          <h1>
            Sejenak untuk diri.
            <br />
            <em>Dirawat sepenuh hati.</em>
          </h1>
          <p className="hero-copy">
            Atur waktu untuk merawat rambut, wajah, dan tubuh Anda di Salon Muslimah Shafwah. Pilih
            perawatan dan jadwal yang nyaman untuk Anda.
          </p>
          <Button asChild>
            <Link href="/reservasi">Pilih jadwal perawatan</Link>
          </Button>
        </div>
        <aside className="hero-note">
          <span className="chapter">01 / Waktu untuk Anda</span>
          <h2>
            Perawatan yang
            <br />
            mengikuti ritme Anda.
          </h2>
          <p>
            Lihat durasi dan biaya sebelum memesan. Riwayat perawatan dan poin member tersimpan di
            akun Anda.
          </p>
          <Link href="/layanan">Lihat seluruh layanan</Link>
        </aside>
      </section>
      <section className="section">
        <div className="section-title">
          <div>
            <p className="overline">Menu perawatan</p>
            <h2>Temukan waktu untuk dirawat.</h2>
          </div>
          <Link href="/layanan">Seluruh layanan</Link>
        </div>
        <div className="treatment-list">
          {services.map((s, i) => (
            <Link className="treatment-row" href={`/reservasi?serviceId=${s.id}`} key={s.id}>
              <span className="chapter">0{i + 1}</span>
              <div>
                <small>{s.category.name}</small>
                <h3>{s.name}</h3>
                <p>{s.description}</p>
              </div>
              <div className="price">
                <strong>{rupiah(s.price)}</strong>
                <span>{s.duration} menit</span>
              </div>
            </Link>
          ))}
        </div>
        {!services.length && <p>Menu perawatan belum tersedia. Silakan hubungi salon.</p>}
      </section>
      <section className="contact section" id="kontak">
        <div>
          <p className="overline">Kunjungi Shafwah</p>
          <h2>Rencanakan kunjungan Anda.</h2>
          <p>{settings.address || "Alamat salon belum diatur oleh pengelola."}</p>
          {settings.whatsapp && (
            <Button asChild variant="outline">
              <a
                href={`https://wa.me/${settings.whatsapp}?text=${encodeURIComponent("Assalamu'alaikum, saya ingin bertanya tentang perawatan di Shafwah.")}`}
                target="_blank"
                rel="noreferrer"
              >
                Hubungi lewat WhatsApp
              </a>
            </Button>
          )}
          <p className="small muted">
            Pembatalan hingga {settings.cancellationHours} jam sebelum jadwal. Pembayaran transfer
            dan QRIS diverifikasi manual di salon.
          </p>
        </div>
        <div className="hours">
          <h3>Jam pelayanan · WIB</h3>
          {hours.map((h) => (
            <div key={h.weekday}>
              <span>{days[h.weekday]}</span>
              <span>{h.closed ? "Tutup" : `${time(h.opens)} - ${time(h.closes)}`}</span>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
