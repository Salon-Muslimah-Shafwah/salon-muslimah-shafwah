# Shafwah: arah visual dan UX

> **Arsip.** Ini rancangan visual versi awal (Next.js), disimpan sebagai riwayat. Aplikasi sekarang memakai React + Vite; lihat [README utama](../README.md) dan [README frontend](../frontend/README.md).

## Referensi yang diperiksa

Riset pada 20 Oktober 2026, dengan membuka situs dan memeriksa tampilan di browser:

- [Heyday](https://www.heydayskincare.com/): foto tindakan facial dan akses booking yang langsung terlihat. Shafwah mengambil kejelasan subjek foto dan prioritas tindakannya.
- [Hershesons](https://www.hershesons.com/pages/stores): foto salon berukuran besar, navigasi ringkas, dan jarak antarelemen. Shafwah mengambil proporsi foto dan penggunaan ruang kosong.
- [Aesop Facial Appointments](https://www.aesop.com/uk/r/facial-appointments/): ditinjau melalui teks hasil pencarian untuk cara menjelaskan kunjungan. Tampilan langsung terhalang HTTP 403, sehingga tidak dijadikan bukti referensi visual.

Desain menggunakan komposisi sendiri dan foto treatment yang dibuat untuk Shafwah. Tidak mengambil gambar, logo, atau testimoni dari situs referensi.

## Keputusan desain

Audiens: perempuan yang ingin memilih perawatan, mengetahui biaya, dan menjadwalkan kunjungan dari ponsel. Mengikuti koreksi pemilik pada 21 Oktober 2026: hijau dominan, pink, dan ungu yang terlihat jelas. Karakter: hangat, ekspresif, mudah didekati. ENERGY 3 / RHYTHM 3 / MOTION 2.

- Foto facial menjadi fokus beranda, dengan bingkai atas melengkung dan panel pink yang bertumpuk di bawahnya. Panel menghubungkan foto dengan menu perawatan.
- Judul serif Georgia memberi karakter editorial dan tersedia tanpa unduhan font. Sans-serif pada informasi harga, durasi, formulir, dan panel operasional menjaga keterbacaan.
- Hero hijau `#214a3d`, tombol/bingkai foto pink `#f2c6d2`, dasar halaman pink pucat `#fff5f7`, dan panduan reservasi ungu `#60416f`. Lilac `#e8d9f1` memisahkan hero dan menu. Warna diatur sebagai variabel pada `.landing-page`.
- Judul pendek dan ruang kosong membedakan hierarki. Daftar layanan menjadi menu berbaris, dengan harga dan durasi di kolom tersendiri.
- Komposisi berubah dari foto + teks, catatan singkat, menu asimetris, panduan kunjungan, lalu informasi lokasi/jam. Tidak ada blok testimoni atau statistik tanpa sumber.
- Panah mengarahkan ke tindakan pemilihan/booking. Ikon mata, menu, kalender, dan jam pada formulir menjelaskan kontrol atau data. Gerakan pada panah dan kartu memberikan respons hover.
- Tombol reservasi publik berbentuk kapsul, kartu kategori bersudut lembut, dan panel panduan ungu memiliki jarak dari tepi halaman. Form operasional mempertahankan bentuk yang lebih ringkas.
- Kategori berasal dari database beserta jumlah layanan aktif. Empat kategori ditampilkan dalam empat kolom desktop dan dua kolom ponsel; seluruh kartu menuju filter menu yang sesuai.
- Footer memiliki panel ajakan reservasi pink, bagian navigasi hijau tua, dan wordmark Shafwah. Lebar kontennya sejajar dengan bagian kontak, tombol reservasi berbentuk kapsul, dan sudut atas pink menyatu dengan latar halaman tanpa potongan hijau. Kelompok tautan mengikuti kebutuhan pengunjung: menu, akun, panduan, lokasi/jam, dan kebijakan. Tidak ada tautan sosial atau alamat rekaan.
- Footer berada di `src/components/site-footer.tsx` agar layout utama tetap mudah dibaca.

## Loading dan animasi

- `BrandLoader` memakai bunga SVG delapan kelopak pink/lilac yang mengembang bergantian dan berputar perlahan, orbit tipis, serta halo lembut. Monogram S tetap stabil agar mudah dibaca. Wordmark dan label salon tampil pada versi halaman; versi ringkas memakai emblem 96 px tanpa ruang kosong akibat scaling. Garis loading bersifat indeterminate, tanpa persentase buatan. Dipakai oleh fallback halaman Next.js dan state pemuatan data bersama.
- Animasi loader hanya memakai transform dan opacity melalui CSS, tanpa dependency, timer JavaScript, atau durasi tunggu minimum. Status diumumkan melalui live region yang stabil, sementara dekorasi disembunyikan dari pembaca layar. Reduced motion menampilkan emblem dan indikator statis.
- Loading data dan fallback Next.js tetap mengikuti proses request tanpa waktu tunggu minimum. Khusus beranda, `LandingIntro` menampilkan animasi pembuka 2,4 detik setiap halaman dipasang, termasuk kunjungan awal, refresh, dan kembali dari halaman lain. Intro bertahan 1,68 detik lalu memudar selama 0,72 detik melalui Web Animations API; tidak memakai storage sesi atau bergantung pada status cache.
- Intro beranda sudah terlihat dari render server agar konten beranda tidak berkedip sebelum hydration. Intro bersifat dekoratif, disembunyikan dari pembaca layar, dan tidak menangkap klik atau mengunci scroll/navigasi. Aturan `noscript` menyembunyikannya jika JavaScript nonaktif; CSS menyembunyikannya sejak render awal untuk reduced motion. Animasi dibatalkan ketika komponen dilepas atau pengguna mengaktifkan reduced motion. Halaman lain tidak memasang intro.
- Judul hero terbuka satu kali saat masuk. Empat bagian pengantar muncul saat masuk viewport melalui IntersectionObserver dan Web Animations API; kontennya tetap tersedia jika JavaScript tidak aktif.
- Foto hero merespons pointer mouse dengan kemiringan maksimal 2,5 derajat. Posisi dihitung lewat requestAnimationFrame dan dikembalikan saat pointer keluar.
- Preferensi reduced motion menonaktifkan animasi CSS, membatalkan animasi bagian yang sedang berjalan, dan menghentikan efek pointer. Efek hover yang bergerak hanya aktif untuk perangkat dengan pointer presisi.
- Implementasi memakai API browser dan CSS, tanpa dependency animasi tambahan.
- Intro diperiksa lewat browser pada kunjungan awal, refresh, navigasi ke Perawatan (tanpa intro), dan kembali ke beranda (intro diputar ulang). Pengujian dengan bundle JavaScript ditahan memastikan overlay sudah terlihat (opacity 1, posisi fixed) sebelum hydration, lalu memudar setelah JavaScript dimuat. Reduced motion dan mode tanpa JavaScript juga diperiksa agar halaman tidak tertutup intro.

## Perilaku yang dipertahankan

- Harga, layanan, jam buka, kebijakan pembatalan, dan kontak berasal dari database.
- Banner mode pengembangan dihapus sesuai permintaan pemilik. Deskripsi layanan mengikuti isi database. Foto sintetis ditandai sebagai ilustrasi.
- Pemilihan layanan diteruskan melalui login dan pendaftaran. Redirect setelah login dibatasi ke halaman akun atau reservasi internal.
- Jam tersedia ditampilkan sekali meskipun ada beberapa terapis. Terapis dipilih sesudah jam, dengan pilihan otomatis.
- Tombol konfirmasi terkunci selama pengiriman. Kunci idempotensi dipertahankan saat mencoba ulang permintaan yang sama.
- Form memiliki label, error yang terhubung ke input, fokus keyboard, tombol tampilkan password, serta status loading/success/error.
- Menu ponsel dapat ditutup dengan Escape atau klik di luar; Escape mengembalikan fokus ke tombol.

## Halaman masuk

- Halaman `/masuk` berdiri sendiri tanpa header dan footer publik. `SiteChrome` merespons perpindahan route, sehingga keduanya kembali ketika pengguna membuka halaman publik.
- ENERGY 3 / RHYTHM 3 / MOTION 2. Form menjadi fokus; foto perawatan yang sudah ada ditempatkan dalam bingkai lengkung pink di atas bidang hijau. Ponsel menampilkan form satu kolom agar foto tidak memperpanjang alur login.
- Georgia dan warna hijau mengikuti identitas beranda. Dasar terang membantu keterbacaan input; aksen pink dibatasi pada panel ilustrasi.
- Form memakai validasi, tombol sandi, fokus keyboard, dan penguncian selama request dari komponen bersama. Pesan pemrosesan dan sukses disesuaikan untuk login.
- Animasi masuk singkat memperkenalkan form tanpa menunda interaksi. Reduced motion menonaktifkannya.
- Diperiksa pada lebar 320, 390, 600, 768, 1024, 1440, dan 2000 px; tanpa overflow. Zoom teks 200% dan urutan Tab diperiksa. Login owner sungguhan mencapai `/admin` setelah password akun demo lokal disinkronkan.
- Klik wordmark dan kembali ke beranda menuju `/`; daftar membawa pilihan reservasi; kebijakan membuka `/privasi` dan `/ketentuan`. Pengujian respons penolakan yang disimulasikan memeriksa loading, error, dan kemampuan mencoba ulang.

Rancangan dan pengujian dashboard admin dicatat di [dashboard.md](dashboard.md).

## Aset hero

`public/images/shafwah-treatment.png`, dibuat dengan Imagegen bawaan. Tokoh fiktif, bukan dokumentasi pelanggan atau terapis sebenarnya. `next/image` menyediakan ukuran responsif dan optimasi runtime.

Prompt:

> Photorealistic natural website hero for Salon Muslimah Shafwah, an Indonesian women-only salon. Clearly adult Indonesian female therapist in a plain sage hijab and modest long sleeves gently applies a facial mask with a brush to a clearly adult reclining Indonesian customer. Customer's hair wrapped in a cream towel, body covered in a cream salon blanket. Simple ordinary salon, cream wall, clean treatment chair, folded towels, warm natural daylight, authentic skin texture. Portrait 4:5 medium close-up showing the face, therapist and working hands. Calm candid mood, no luxury architecture, no gold fittings, no text, logos, watermarks, product labels or medical equipment. Fictional illustrative people.

## Verifikasi

- Beranda diperiksa pada 320, 360, 390, 768, dan 1440 px: tidak ada overflow horizontal; header tetap satu baris.
- Menu ponsel, Escape, filter Wajah (3 dari 12 layanan), tautan layanan ke login, kelanjutan ke pendaftaran, toggle password, dan empat error pada formulir pendaftaran kosong diperiksa lewat browser.
- Screenshot desktop dan ponsel diperiksa secara visual.
- Kontras tema hijau/pink/ungu diukur ulang untuk teks hero, tombol pink, dan bagian panduan reservasi.
- Empat tautan kategori diperiksa: jumlah layanan di kartu sesuai hasil menu. Tombol reservasi footer menuju login, tautan privasi membuka halaman yang sesuai, dan tombol kembali ke atas bekerja.
- Kontras teks sekunder footer 8,62:1; teks ungu pada panel pink 5,55:1.
- Loading halaman terlihat saat browser disimulasikan pada koneksi lambat, lalu diganti konten setelah pemuatan selesai.
- Efek pointer, reset saat keluar, hover kartu, dan perubahan reduced motion diperiksa. Saat reduced motion aktif, foto tanpa transform dan jumlah animasi berjalan adalah nol.
- Tes unit mencakup redirect internal dan penggabungan jam tersedia, selain tes aturan bisnis/HTTP.
- Perbaikan footer diperiksa ulang pada 320, 390, 768, 1440, dan 2000 px tanpa overflow horizontal. Lebar foto hero dibatasi ke kolomnya agar min-height desktop tidak memperlebar foto pada tablet.
- Loader halaman diperiksa secara visual pada 320, 390, dan 1440 px; versi ringkas pada 390 px. Pengujian memakai markup hasil render komponen asli di halaman dengan stylesheet aplikasi; bukan simulasi navigasi lambat. Bunga memiliki delapan kelopak, status tetap tersedia, dan jumlah animasi menjadi nol saat reduced motion aktif.
- Pemeriksaan ini tidak menyatakan seluruh kontrol admin atau transaksi pembayaran telah diuji melalui browser.
