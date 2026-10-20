import Link from "next/link";
import { db } from "@/server/db";
import { rupiah } from "@/lib/format";
export const dynamic = "force-dynamic";
export default async function Services({
  searchParams,
}: {
  searchParams: Promise<{ kategori?: string }>;
}) {
  const { kategori } = await searchParams;
  const categories = await db.serviceCategory.findMany({ orderBy: { name: "asc" } });
  const services = await db.service.findMany({
    where: { active: true, ...(kategori ? { categoryId: kategori } : {}) },
    include: { category: true },
    orderBy: { name: "asc" },
  });
  return (
    <section className="section">
      <div className="service-menu-heading">
        <div>
          <p className="overline">Menu Shafwah</p>
          <h1>Perawatan untuk Anda.</h1>
          <p>Temukan yang Anda butuhkan. Lihat harga dan durasinya, lalu pilih waktu kunjungan.</p>
        </div>
        <span className="menu-count">{services.length} perawatan tersedia</span>
      </div>
      <nav className="tabs" aria-label="Kategori layanan">
        <Link href="/layanan" aria-current={!kategori ? "page" : undefined}>
          Semua perawatan
        </Link>
        {categories.map((c) => (
          <Link
            href={`/layanan?kategori=${c.id}`}
            key={c.id}
            aria-current={kategori === c.id ? "page" : undefined}
          >
            {c.name}
          </Link>
        ))}
      </nav>
      <div className="treatment-list">
        {services.map((s, index) => (
          <Link href={`/reservasi?serviceId=${s.id}`} key={s.id} className="treatment-row">
            <span className="chapter" aria-hidden="true">
              {String(index + 1).padStart(2, "0")}
            </span>
            <div>
              <small>{s.category.name}</small>
              <h2>{s.name}</h2>
              <p>{s.description}</p>
            </div>
            <div className="price">
              <strong>{rupiah(s.price)}</strong>
              <span>{s.duration} menit</span>
              <span className="treatment-action">Pilih perawatan</span>
            </div>
          </Link>
        ))}
      </div>
      {!services.length && (
        <p className="empty-state">Belum ada perawatan dalam kategori ini. Pilih kategori lain.</p>
      )}
    </section>
  );
}
