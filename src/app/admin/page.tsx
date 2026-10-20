import { requireActor } from "@/server/auth";
import { report } from "@/server/services/reports";
import { RevenueChart } from "@/features/reports/revenue-chart";
import { rupiah } from "@/lib/format";
export default async function Page() {
  const data = await report(await requireActor());
  return (
    <>
      <h1>Ringkasan salon</h1>
      <p>Aktivitas hari ini dan pembayaran 30 hari terakhir. Semua angka dihitung dari database.</p>
      <div className="metrics">
        {[
          ["Penjualan lunas hari ini", rupiah(data.todaySales)],
          ["Refund hari ini", rupiah(data.todayRefunds)],
          ["Reservasi hari ini", data.bookings],
          ["Perawatan selesai hari ini", data.completed],
          ["Total pelanggan", data.customers],
          ["Member Silver / Gold aktif", data.members],
        ].map(([name, value]) => (
          <div key={name}>
            <span>{name}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      <section className="subsection">
        <h2>Berapa penjualan dan refund selama 30 hari terakhir?</h2>
        <p className="muted">
          Pembayaran dihitung pada tanggal penerimaan, refund pada tanggal pengembalian. Angka ini
          bukan laba.
        </p>
        <RevenueChart data={data.chart} />
        <details>
          <summary>Lihat tabel pembayaran harian</summary>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Tanggal (WIB)</th>
                  <th>Penjualan</th>
                  <th>Refund</th>
                </tr>
              </thead>
              <tbody>
                {data.chart.map((day) => (
                  <tr key={day.day}>
                    <td>{day.day}</td>
                    <td>{rupiah(day.sales)}</td>
                    <td>{rupiah(day.refunds)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>
      <section className="subsection">
        <h2>Perawatan terlaris dalam 30 hari</h2>
        {data.popular.map((service) => (
          <div className="summary-row" key={service.name}>
            <span>{service.name}</span>
            <strong>{service._sum.quantity ?? 0} perawatan</strong>
          </div>
        ))}
        {!data.popular.length && (
          <p>Belum ada layanan dengan pembayaran lunas dalam periode ini.</p>
        )}
      </section>
    </>
  );
}
