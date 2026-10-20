# Salon Muslimah Shafwah

Aplikasi pengelolaan satu salon khusus perempuan. Situs pelanggan dan panel operasional menggunakan database PostgreSQL yang sama. Implementasi ini masih dalam pengembangan; lihat status verifikasi dan pekerjaan tersisa sebelum dipakai untuk operasional.

## Menjalankan secara lokal

Prasyarat: Node.js 22.18+ dengan npm, PostgreSQL lokal, dan akses registry npm pada instalasi pertama. Docker Compose tersedia sebagai alternatif jika belum mempunyai PostgreSQL.

```bash
npm install
cp -n .env.example .env
```

Isi `.env`:

- `DATABASE_URL`: `postgresql://postgres@localhost:5432/shafwah?schema=public` untuk PostgreSQL lokal tanpa password. Sesuaikan user dan port dengan instalasi lokal. Konfigurasi ini mengikuti autentikasi server yang sudah ada.
- `POSTGRES_PASSWORD`: hanya dipakai untuk alternatif Docker Compose; tidak digunakan oleh koneksi PostgreSQL lokal di atas.
- `AUTH_URL`: `http://localhost:3000`. Origin browser dan variabel ini harus sama.
- `AUTH_SECRET`: nilai acak. Buat dengan `node -e 'console.log(require("node:crypto").randomBytes(32).toString("base64url"))'`.
- `SEED_DEMO_PASSWORD`: kata sandi khusus data pengembangan, minimal 12 karakter.

Jangan commit `.env`. Jika `.env` sudah dibuat oleh sesi implementasi, gunakan berkas tersebut atau sesuaikan nilainya.

Jika memakai PostgreSQL yang sudah terpasang, buat database aplikasi sekali jika belum ada:

```bash
createdb -w -h localhost -U postgres shafwah
```

Kemudian jalankan migrasi dan aplikasi:

```bash
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev
```

Buka `http://localhost:3000`. Aplikasi menggunakan PostgreSQL lokal pada port `5432` sesuai `DATABASE_URL`.

Alternatif Docker: isi `POSTGRES_PASSWORD`, ubah `DATABASE_URL` menjadi `postgresql://shafwah:<password>@127.0.0.1:55432/shafwah?schema=public`, lalu jalankan `docker compose up -d db` sebelum migrasi. Compose membuat database `shafwah` otomatis, memublikasikan PostgreSQL hanya ke loopback pada port `55432`, dan menyimpan data di volume `shafwah_postgres`.

Seed membuat 1 pemilik, 2 kasir/admin, 4 terapis, 20 pelanggan, 12 layanan, 10 produk, 3 tier, 12 reservasi, dan 8 transaksi pembayaran. Akun pemilik: `owner@shafwah.example`; pelanggan: `pelanggan1@shafwah.example`. Semua akun contoh menggunakan `SEED_DEMO_PASSWORD`. Nama, nomor, harga, dan alamat email seed adalah data buatan yang diberi penanda pengembangan, bukan data pelanggan nyata. Seed tidak menghapus data dan menolak database dengan mode demo nonaktif.

## Arsitektur

Struktur dan aturan pengembangan ada di [agent.md](agent.md). Proyek memakai modular monolith: satu aplikasi, satu database, dengan batas domain yang jelas.

```text
src/app/                  Routing Next.js, halaman server, dan layout
src/app/api/              Handler HTTP pendek, satu resource per route
src/features/<domain>/    API browser bertipe dan layar interaktif per domain
src/components/           Komponen bersama; ui/ berisi primitive shadcn/ui
src/server/auth.ts        Auth.js dan pencarian identitas pengguna terkini
src/server/db.ts          Satu instance Prisma
src/server/http.ts        Validasi request dan pemetaan error HTTP
src/server/services/      Use case bisnis dan query dengan pemeriksaan izin
src/lib/                  Aturan murni, schema, Axios, dan format tampilan
src/types/                DTO browser dan augmentasi tipe Auth.js
prisma/                   Schema, migrasi SQL, seed
tests/                    Tes aturan bisnis, HTTP, dan integrasi database
```

Contoh alur reservasi:

1. `features/reservations/api.ts` mengirim request melalui Axios bersama.
2. `app/api/reservations/route.ts` mengambil pengguna, memvalidasi request, dan memanggil service.
3. `server/services/reservations.ts` memeriksa hak akses, kepemilikan, jam salon, shift, cuti, kelayakan layanan, dan bentrok.
4. Service membuat reservasi dan audit dalam transaksi Prisma. PostgreSQL melindungi interval terapis dengan exclusion constraint.

Aturan bisnis tidak ditempatkan di komponen atau handler HTTP. Halaman server memanggil service langsung. Tidak ada request HTTP internal dari server ke API sendiri, repository pembungkus Prisma, generic CRUD controller, atau dependency-injection container.

Panggilan browser hanya melalui Axios. Login dan logout menggunakan endpoint Auth.js dengan CSRF token serta header pengembalian URL. Auth.js 5 dipasang pada versi `5.0.0-beta.30` mengikuti [panduan integrasi App Router](https://authjs.dev/getting-started/installation?framework=Next.js); status beta ini perlu diperhitungkan saat menyiapkan produksi. Prisma 6 dipin karena tersedia untuk validasi lokal; perubahan versi dan lockfile perlu diverifikasi setelah akses registry tersedia.

## Aturan data yang perlu dipertahankan

- Nominal uang disimpan sebagai integer Rupiah. Diskon/pajak memakai basis poin, dengan 100 basis poin = 1%. Total dihitung ulang di server. Alokasi per item memakai hitungan integer yang mempertahankan total, termasuk item gratis dan pembulatan.
- Timestamp disimpan sebagai `timestamptz`, ditampilkan dalam `Asia/Jakarta`. Reservasi menggunakan interval layanan berurutan dan satu jeda setelah seluruh perawatan.
- Reservasi aktif dan selesai mempertahankan interval terapis. Pembatalan dan ketidakhadiran melepaskan interval tersebut. Slot di layar hanya informasi ketersediaan; service memeriksa ulang saat konfirmasi.
- Kunci permintaan unik dan advisory lock PostgreSQL menjaga idempotensi. Penguncian pelanggan, reservasi, dan produk dilakukan dalam transaksi; produk dikunci berurutan untuk mengurangi risiko deadlock.
- Pembayaran, perubahan stok, poin, snapshot benefit member, item invoice, dan audit dibuat atomik. Pembayaran transfer dan QRIS memerlukan verifikasi manual kasir.
- Ledger pembayaran/poin/stok, item penjualan, dan audit tidak dapat diubah atau dihapus. Penjualan hanya dapat beralih menjadi refund penuh dengan alasan. Refund hanya untuk pemilik dan melakukan pembalikan pembayaran, stok, dan poin sekali.
- Refund ditolak jika poin yang perlu dibalik sudah dipakai dan pembalikan menyebabkan saldo negatif. Refund transaksi penukaran terkait lebih dahulu.
- Pemilik memiliki akses laporan, biaya produk, konfigurasi, staf, dan refund. Kasir/admin mengakses operasional. Terapis hanya mengakses jadwal yang ditugaskan dan progres layanan. Pelanggan hanya mengakses profil, jadwal, dan invoice miliknya.
- Hak akses akun dibaca kembali dari database pada setiap request agar penonaktifan berlaku tanpa menunggu JWT berakhir. Token tidak menyimpan salinan role sebagai sumber otoritas.
- Request mutasi harus berupa JSON dari origin `AUTH_URL` dan dibatasi 20 KB. Login dan reservasi memakai penghitung rate limit PostgreSQL.

Migrasi `202610200002_integrity` berisi constraint dan trigger di luar kemampuan deklaratif Prisma. Gunakan migrasi yang dilacak, bukan hanya `prisma db push`, agar perlindungan ini ikut diterapkan.

## Cakupan yang sudah ditulis

- Situs pelanggan: beranda, kategori layanan dari database, daftar/masuk, pilihan waktu dan terapis, reservasi beberapa layanan, akun, profil, jadwal, pembatalan/penjadwalan ulang, poin, dan invoice cetak.
- Operasional: reservasi harian dan progres, pelanggan walk-in, POS layanan/produk, pembayaran reservasi selesai, transaksi, invoice, refund penuh pemilik, ekspor CSV, tier member, layanan dan produk aktif/nonaktif, penyesuaian stok, staf dengan shift per hari, pengaturan salon, jejak audit, dan grafik pembayaran 30 hari.
- Harga modal produk disembunyikan dari respons untuk kasir/admin. Catatan pelanggan tidak disertakan pada respons akun pelanggan lain atau jadwal terapis.
- Tampilan menggunakan foto ilustrasi facial, hero hijau tua dengan panel foto bertumpuk, tombol pink, aksen lilac, kategori perawatan dari database, dan panduan kunjungan ungu. Footer memiliki panel reservasi, navigasi kunjungan, kebijakan, serta wordmark besar. Navigasi ponsel, error formulir, pilihan jam dan terapis, serta kelanjutan booking melalui login/daftar ditangani secara eksplisit. Referensi, alasan desain, dan asal gambar tercatat di [docs/design.md](docs/design.md).
- Loading halaman/data menggunakan animasi monogram Shafwah. Beranda memiliki animasi masuk, respons hover, dan gerakan foto mengikuti pointer; seluruh gerakan mengikuti reduced motion.

## Pengujian

```bash
npm run format:check
npm run db:validate
npm run typecheck
npm run lint
npm test
npm run build
```

Tes integrasi harus memakai database terpisah dengan nama berakhiran `_test`. Tes menolak database lain. Contoh setelah database lokal berjalan:

```bash
createdb -w -h localhost -U postgres shafwah_test
DATABASE_URL='postgresql://postgres@localhost:5432/shafwah_test?schema=public' npm run db:migrate
DATABASE_URL='postgresql://postgres@localhost:5432/shafwah_test?schema=public' npm run test:integration
```

Alur integrasi meliputi dua permintaan reservasi bersamaan, batas jam kerja/cuti, kepemilikan, penyelesaian perawatan, pembayaran idempoten, harga member, poin, penukaran, invoice unik, penurunan stok, refund terlarang, dan pembalikan refund. Data uji mempunyai identitas unik dan dibiarkan di database uji untuk pemeriksaan; jangan jalankan pada database operasional.

Constraint database dapat diperiksa terpisah dengan:

```bash
psql '<database-url>' -v ON_ERROR_STOP=1 -f tests/database-integrity.sql
```

Skrip tersebut memakai transaksi yang di-rollback. Tetap gunakan database pengembangan atau pengujian.

## Status verifikasi sesi implementasi

- Prisma schema validation dan client generation berhasil.
- Migrasi SQL berhasil diterapkan pada PostgreSQL lokal dalam mode standalone tanpa socket.
- Tes SQL untuk interval bentrok/jeda, stok negatif, saldo poin negatif, ledger immutable, total penjualan immutable, dan invoice unik berhasil.
- 16 tes aturan bisnis, batas HTTP, redirect login, dan penggabungan jam tersedia lulus.
- Typecheck keseluruhan, lint, dan production build berhasil dengan dependency lokal yang terpasang.
- Kontras warna teks/tombol utama diukur; batas input diukur sebagai elemen nonteks.
- Server lokal berhasil dibuka melalui browser, dengan menu dari database. Beranda/menu diperiksa pada lebar 320, 390, 768, dan 1440 px. Filter kategori, navigasi ponsel, Escape, kelanjutan pilihan layanan ke login/daftar, toggle password, dan validasi pendaftaran kosong berhasil diperiksa.
- Pengelola dependency proyek adalah npm, dengan `package-lock.json` hasil resolusi npm. Instalasi bersih `npm ci` belum berhasil diverifikasi: registry mengembalikan `EAI_AGAIN` saat mengambil metadata `ajv`. Build yang berhasil menggunakan dependency lokal yang sudah ada.
- Repository GitHub `salon-muslimah-shafwah` belum dibuat oleh sesi ini karena `api.github.com` tidak dapat diakses. Folder `.git` yang tersedia di sesi ini juga tidak berisi repository Git yang dapat digunakan.

## Pekerjaan yang masih tersisa

- Verifikasi login berhasil, konfirmasi booking/POS melalui browser, seluruh kontrol admin, dan tes transaksi bersamaan. Pemeriksaan tampilan publik dan build tidak menggantikan pengujian alur operasional lengkap.
- Kalender mingguan/bulanan dan pencarian/paginasi lanjutan. Daftar operasional dibatasi 100 hasil terbaru; ekspor CSV dibatasi 10.000 transaksi.
- UI pengelolaan cuti/pengecualian hari libur, penugasan ulang terapis, serta pengelolaan gambar. Model dan pemeriksaan cuti/libur tersedia, tetapi belum ada layar pengelolaannya.
- Penggabungan profil walk-in dengan akun yang diverifikasi, pemulihan kata sandi, dan verifikasi email/nomor. Pendaftaran dengan nomor yang sudah ada ditolak untuk mencegah pengambilalihan profil.
- Aturan otomatis kelayakan/perpanjangan tier, refund sebagian, opsi diskon tambahan, dan laporan lanjutan (repeat rate, beban staf, funnel, rentang waktu khusus). Saat ini tier diberikan manual, diskon mengikuti tier, refund selalu penuh, dan laporan menampilkan penjualan/refund secara terpisah.
- Ulasan pelanggan asli, foto dan informasi salon yang disetujui pemilik, kebijakan privasi/ketentuan final, operasional backup, serta penyiapan deployment.

WhatsApp yang tersedia hanya tautan manual `wa.me`. QRIS yang tersedia hanya pencatatan verifikasi manual. Aplikasi tidak mengklaim pengiriman pesan otomatis atau integrasi payment gateway.
