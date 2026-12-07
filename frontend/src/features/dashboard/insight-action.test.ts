import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { insightSteps } from "./insight-action";

describe("insightSteps", () => {
  it("membuang kalimat yang sudah tertulis di pesan, menyisakan saran baru", () => {
    assert.equal(
      insightSteps({
        message:
          "Layanan terlaris 30 hari terakhir adalah Creambath B (42 kali), Hair Spa B (30), dan Cuci Blow (21). Pastikan perlengkapannya selalu siap.",
        action:
          "Pastikan perlengkapan dan stok untuk layanan itu cukup. Pertimbangkan menawarkannya dalam paket.",
      }),
      "Pertimbangkan menawarkannya dalam paket.",
    );
    assert.equal(
      insightSteps({
        message:
          "Kontribusi omzet Eli 12% di bawah rata-rata tim. Tinjau pembagian pelanggan dan jadwal.",
        action:
          "Tinjau pembagian pelanggan dan jadwal. Pastikan perbedaan bukan karena cuti atau perannya (misalnya pemilik yang juga melayani).",
      }),
      "Pastikan perbedaan bukan karena cuti atau perannya (misalnya pemilik yang juga melayani).",
    );
  });

  it("null bila seluruh saran sudah ada di pesan", () => {
    assert.equal(
      insightSteps({
        message: "Tunai 64% dari transaksi. Lakukan hitung kas harian dan dorong pembayaran QRIS.",
        action: "Lakukan hitung kas harian dan arahkan pelanggan ke QRIS.",
      }),
      null,
    );
    assert.equal(
      insightSteps({
        message:
          "Omzet 12 Okt sebesar Rp 150.000, jauh di bawah biasanya. Periksa penyebabnya (libur, stylist absen, atau pencatatan).",
        action: "Cek penyebabnya: libur, stylist absen, atau transaksi belum tercatat.",
      }),
      null,
    );
  });

  it("kalimat bersyarat dan kode aturan internal tidak ditampilkan", () => {
    assert.equal(
      insightSteps({
        message: "Omzet 30 hari terakhir Rp 35.000.000 atau 8% dibanding periode sebelumnya.",
        action:
          "Jika naik, cari penyebabnya dan pertahankan. Jika turun, cek kategori mana yang turun (INS-04) dan jadwal stylist.",
      }),
      null,
    );
  });

  it("saran yang belum disebut pesan tetap tampil utuh", () => {
    assert.equal(
      insightSteps({
        message: "Member Champions (49 orang, 19,6% member) menyumbang 33,7% belanja member.",
        action:
          "Jaga hubungan dengan member Champions, misalnya ucapan terima kasih atau prioritas layanan.",
      }),
      "Jaga hubungan dengan member Champions, misalnya ucapan terima kasih atau prioritas layanan.",
    );
  });

  it("null bila backend tidak mengirim langkah", () => {
    assert.equal(insightSteps({ message: "Apa saja.", action: "" }), null);
    assert.equal(insightSteps({ message: "Apa saja." }), null);
  });
});
