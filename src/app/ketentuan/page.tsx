import { db } from "@/server/db";
export const dynamic = "force-dynamic";
export default async function Page() {
  const settings = await db.businessSettings.findUniqueOrThrow({ where: { id: 1 } });
  return (
    <article className="section prose">
      <h1>Ketentuan reservasi</h1>
      <p>
        Pelayanan Shafwah dikhususkan untuk perempuan. Reservasi mengikuti ketersediaan terapis, jam
        buka, dan durasi perawatan.
      </p>
      <p>
        Pembatalan atau penjadwalan ulang melalui akun tersedia hingga {settings.cancellationHours}{" "}
        jam sebelum jadwal. Untuk perubahan setelah batas tersebut, hubungi salon.
      </p>
      <p>
        Harga reservasi dicatat saat pemesanan. Diskon member dan poin dihitung saat transaksi oleh
        kasir. Transfer bank dan QRIS manual baru dicatat lunas setelah diverifikasi kasir. Aplikasi
        ini tidak memproses pembayaran QRIS otomatis.
      </p>
      <p>
        Permintaan pengembalian dana ditangani pemilik salon dengan alasan yang dicatat. Hubungi
        pengelola jika ada kekeliruan tagihan.
      </p>
    </article>
  );
}
