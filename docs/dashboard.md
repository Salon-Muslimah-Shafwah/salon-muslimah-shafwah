# Dashboard operasional Shafwah

> **Arsip.** Ini rancangan dashboard versi awal (Next.js), disimpan sebagai riwayat. Aplikasi sekarang memakai React + Vite; lihat [README utama](../README.md) dan [README frontend](../frontend/README.md).

## Referensi

- [Salon Management System Dashboard Skins, MindInventory](https://dribbble.com/shots/18671960-Salon-Management-System-Dashboard-Skins): gambar diperiksa langsung. Referensi untuk pemisahan navigasi, analisis, dan agenda; warna dan komposisi Shafwah disusun sendiri.
- [Salon dashboard design, Behance](https://www.behance.net/gallery/230719825/Salon-dashboard-design): ditemukan lewat pencarian gambar. Halaman langsung dibatasi HTTP 403 dan CDN gambar mengembalikan 404, sehingga tidak diklaim sebagai referensi visual yang berhasil diperiksa.
- [Salon Booking Management Dashboard, Behance](https://www.behance.net/gallery/254710503/Salon-Booking-Management-Dashboard-SaaS-UXUI-Design): deskripsi terindeks menekankan kejelasan jadwal dan status. Halaman langsung dibatasi HTTP 403.

Tidak ada gambar, logo, nama pengguna, atau angka dari referensi yang dipakai sebagai data aplikasi.

## Keputusan desain

Membaca halaman ini sebagai ruang kerja pemilik salon untuk memeriksa pembayaran dan jadwal, dengan bahasa visual Shafwah. ENERGY 2 / RHYTHM 2 / MOTION 1.

- Sidebar memisahkan operasional dari pengelolaan salon; header publik dan footer tidak dirender di seluruh route admin agar pekerjaan mendapat ruang penuh.
- Bidang hijau menandai penjualan hari ini sebagai fokus. Reservasi dan pelanggan dikelompokkan dengan jumlah selesai dan member aktif, mempertahankan enam angka lama dalam tiga kelompok yang berkaitan.
- Latar terang dan sans-serif mengikuti kebutuhan membaca angka serta mengisi formulir. Georgia tetap pada wordmark untuk menghubungkan ruang admin dengan situs salon.
- Grafik dan transaksi mendapat kolom lebar; agenda dan perawatan terlaris berada di kolom pendamping. Tablet menyusun ulang panel; ponsel memakai menu dialog dan baris transaksi yang menampilkan status serta nominal tanpa scroll tabel.
- Warna status disertai teks. Ikon kalender, kasir, pelanggan, stok, dan pengaturan menerangkan tujuan navigasi; panah hanya menandai perpindahan ke halaman terkait.
- Sudut 7 px dipakai untuk kontrol dan 11 px untuk panel. Batas panel memisahkan data tanpa bayangan, glow, atau efek kaca.
- Gerak dibatasi pada respons hover. Grafik tidak dianimasikan agar perubahan periode langsung terlihat dan reduced motion tidak memerlukan logika tambahan.
- Menu ponsel memakai dialog browser, termasuk fokus modal, Escape, tombol tutup, dan penutupan saat memilih halaman.

## Sumber dan perilaku data

- Ringkasan memakai service `report`, dengan izin OWNER di server. Transaksi terbaru dibatasi lima dan hanya memilih field yang ditampilkan. Transaksi tanpa profil pelanggan ditandai sebagai pelanggan umum.
- Grafik mengisi hari tanpa pembayaran dengan nol selama 30 hari WIB. Pilihan 7/30 hari mengubah grafik, total, dan rincian harian bersama-sama.
- Penjualan dan refund dihitung terpisah; refund nol tidak ditampilkan sebagai angka negatif.
- Agenda menggunakan service reservasi yang sama dengan halaman operasional, termasuk validasi tanggal. Kartu ringkasan tetap mewakili hari ini ketika tanggal agenda diubah.
- Buat reservasi membuka pemilihan pelanggan. Ekspor memakai endpoint CSV yang sudah ada; invoice membuka transaksi yang dipilih.
- Loading memakai `BrandLoader`; error memakai batas error admin dengan tombol coba kembali. Periode, agenda, transaksi, dan perawatan kosong mempunyai penjelasan serta langkah berikutnya.

## Bukti pemeriksaan

- Login owner diuji di browser sampai `/admin` dengan akun demo lokal.
- Lebar 320, 390, 600, 768, 1024, 1280, 1440, dan 2000 px diperiksa tanpa overflow halaman.
- Tombol 7/30 hari mengubah tabel menjadi 7/30 baris; total dan grafik mengikuti pilihan.
- Filter agenda 21 Oktober 2026 menampilkan reservasi tersimpan untuk tanggal tersebut.
- Ekspor mengunduh `transaksi-shafwah.csv`; invoice membuka invoice yang dipilih.
- Seluruh tautan sidebar membuka route terkait: ringkasan, reservasi, pelanggan, kasir, layanan, inventori, staf, dan pengaturan. Header/footer publik tidak muncul pada route tersebut.
- Tombol buat reservasi membuka pelanggan; menu ponsel membuka dialog, menutup dengan Escape/tombol tutup, dan menutup setelah navigasi.
- Logout melalui keyboard menghapus sesi pada konteks uji terpisah; akses admin berikutnya dialihkan ke login dan endpoint laporan mengembalikan 401.
- Zoom teks 200% pada lebar 390 px tidak menimbulkan overflow; reduced motion menghasilkan nol animasi berjalan.
- Kontras terukur: teks utama 10,68:1; teks sekunder 5,03:1; navigasi 6,46:1; kartu hijau 9,95:1; status 6,16 hingga 6,66:1; batas tombol 3,10:1; fokus 6,38:1.
- Tes `reports.test.ts` memeriksa pengisian tanggal kosong melewati pergantian tahun, urutan, dan total pembayaran/refund yang tetap.
- Tes yang sama memastikan ADMIN, CASHIER, STAFF, THERAPIST, dan CUSTOMER ditolak oleh laporan keuangan sebelum query transaksi dijalankan.
- Seluruh 18 tes lulus. Build produksi melalui `npm run build -- --webpack` berhasil; Turbopack terhambat izin membuka port pemrosesan CSS pada lingkungan ini.
- Pemeriksaan browser terakhir pada dashboard tidak mencatat error console; screenshot desktop dan ponsel diperiksa.

## Anti Slop DURING: Delivery Gate

| Blok                          | Hasil | Bukti                                                                                                                                       |
| ----------------------------- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Hard Gate                     | PASS  | Konten database, tanpa statistik/testimoni rekaan; label status, validasi, feedback, kontras terukur, uji keyboard dan breakpoint.          |
| Purpose Gate                  | PASS  | Alasan warna, layout, font, ikon, radius, dan gerak dicatat di atas; tidak memakai aset baru, glow, kaca, bayangan, atau animasi dekoratif. |
| Liveliness                    | PASS  | Dials 2/2/1; fokus hijau pada penjualan, ritme panel lebar dan pendamping, serta wordmark Shafwah.                                          |
| Craftsmanship & Quality Locks | PASS  | Grafik/periode, tanggal, navigasi, invoice, ekspor, dan menu diuji melalui browser; pembatasan izin tetap pada service server.              |

Pemeriksaan UI ini tidak menjalankan transaksi pembayaran/refund baru atau menyatakan aplikasi siap produksi. Build juga memberi peringatan keamanan untuk versi Next.js yang terpasang; pembaruan dependency tidak termasuk perubahan tampilan ini.
