# Backend Express

Backend independen pada port `8080`, semua API aplikasi berada di `/api/v1`. Cara instalasi dan konfigurasi database ada di [README root](../README.md).

```bash
# Dari root repository:
npm ci
cp backend/.env.example backend/.env
# Isi DATABASE_URL, FRONTEND_URL, API_URL, dan SEED_DEMO_PASSWORD.
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev
```

- Swagger UI: `http://localhost:8080/docs/`
- OpenAPI JSON: `http://localhost:8080/openapi.json`
- File spesifikasi: [docs/openapi.json](docs/openapi.json)
- Liveness: `GET /healthz`
- Koneksi database: `GET /readyz` (`503` bila belum tersedia)

Buka Swagger UI melalui origin yang sama dengan `API_URL`. Jalankan `POST /api/v1/auth/login` untuk membuat cookie, lalu coba endpoint terlindungi. Cookie HttpOnly dikirim otomatis; tidak perlu menyalin token ke kolom Authorize. Untuk logout, kirim JSON `{}` ke `/api/v1/auth/logout`.

Spesifikasi dihasilkan dari [src/openapi.ts](src/openapi.ts) dan schema input Zod yang juga digunakan handler. Setelah mengubah kontrak API, jalankan `npm run docs:export` dari root atau folder backend dan commit file JSON hasilnya. Tes memeriksa kesesuaian spesifikasi, route Express, dan referensi schema.

Alur request: `routes.ts → services/<domain>.ts → Prisma/PostgreSQL`. HTTP parsing, CORS, batas JSON dan pemetaan error ada di `http.ts`; validasi Zod ada di `lib/validation.ts`. Service tetap menjadi tempat pemeriksaan izin, kepemilikan, transaksi, lock, dan audit.

Konfigurasi:

| Environment          | Default/kegunaan                                            |
| -------------------- | ----------------------------------------------------------- |
| `DATABASE_URL`       | Wajib untuk akses PostgreSQL                                |
| `PORT`               | `8080`                                                      |
| `HOST`               | `127.0.0.1`; atur sesuai deployment                         |
| `FRONTEND_URL`       | `http://localhost:5173`, origin frontend yang diizinkan     |
| `API_URL`            | `http://localhost:8080`, origin untuk Swagger UI            |
| `NODE_ENV`           | `production` mengaktifkan Secure pada cookie; gunakan HTTPS |
| `SEED_DEMO_PASSWORD` | Minimal 12 karakter, khusus seed pengembangan               |

Login dibatasi 10 percobaan per email per 15 menit, pendaftaran 30 permintaan global per 15 menit, dan booking 30 permintaan per akun per 15 menit. Counter disimpan di PostgreSQL. Sesi menyimpan hash token acak dan dibaca ulang bersama status akun setiap request.

Layanan eksternal Gen AI dan Data Science belum dikerjakan sesuai arahan tim.

## Member dan riwayat treatment

| Method dan path (setelah `/api/v1`) | Akses dan fungsi                                                                      |
| ----------------------------------- | ------------------------------------------------------------------------------------- |
| `POST /customers`                   | OWNER/ADMIN/CASHIER membuat pelanggan walk-in dengan membership REGULAR               |
| `GET /customers`                    | OWNER/ADMIN/CASHIER mencari dan memfilter member, dengan paginasi                     |
| `GET /customers/{id}`               | OWNER/ADMIN/CASHIER membaca profil, tier, saldo poin dan jumlah kunjungan/transaksi   |
| `PATCH /customers/{id}`             | OWNER/ADMIN/CASHIER mengubah data kontak dan tanggal lahir                            |
| `PATCH /membership/{id}`            | OWNER menetapkan tier dan masa berlaku membership pelanggan                           |
| `DELETE /customers/{id}`            | OWNER mengarsipkan pelanggan; kirim JSON `{}`                                         |
| `PATCH /customers/{id}/status`      | OWNER memulihkan dengan `{"active":true}` atau mengarsipkan dengan `{"active":false}` |
| `GET /customers/{id}/treatments`    | OWNER/ADMIN/CASHIER dan pelanggan pemilik profil membaca riwayat treatment            |

Tanggal lahir `dateOfBirth` opsional saat pendaftaran, pembuatan/edit pelanggan, atau edit `/me`. Formatnya `YYYY-MM-DD`; `null` menghapus tanggal lahir, sedangkan field yang tidak dikirim mempertahankan nilai lama. Tanggal tidak valid atau di masa depan ditolak. Nilai tanggal kalender disimpan sebagai PostgreSQL DATE dan dikirim kembali tanpa perubahan zona waktu.

Contoh filter:

```text
GET /api/v1/customers?q=nama&birthdayMonth=2&birthdayDay=29&page=1&limit=20
GET /api/v1/customers?tierId=id-tier&active=false
GET /api/v1/customers/id-pelanggan/treatments?from=2026-03-01&to=2026-03-31&page=1&limit=20
```

Daftar member dan riwayat treatment mengembalikan `{data,total,page,limit}`; riwayat juga menyertakan identitas pelanggan `{customer:{id,name}}`. Default hanya member aktif, 20 hasil per halaman, maksimal 100. `birthdayDay` harus disertai `birthdayMonth`; filter 29 Februari mengikuti tanggal lahir asli, tanpa memindahkannya otomatis ke 28 Februari. Member tanpa tanggal lahir tidak masuk filter ulang tahun. `tierId` mencocokkan tier yang ditetapkan, termasuk membership kedaluwarsa; kelayakan diskon tetap diperiksa saat pembayaran.

Riwayat mencakup reservasi COMPLETED dan penjualan layanan walk-in. Reservasi yang sudah dibayar dihitung sekali. Produk, reservasi batal, dan data pelanggan lain tidak ikut. Refund tetap muncul dengan status REFUNDED. Filter `from`/`to` inklusif berdasarkan tanggal WIB. `performedAt` menggunakan waktu mulai reservasi atau waktu transaksi untuk walk-in. Nama, harga dan durasi reservasi berasal dari snapshot saat transaksi/pemesanan; durasi, nama terapis dan waktu selesai walk-in `null` karena POS belum merekam data tersebut.

Arsip mempertahankan invoice, ledger, membership, dan audit. Reservasi aktif harus diselesaikan/dibatalkan dan perawatan selesai harus dibayar sebelum profil dapat diarsipkan. Arsip menonaktifkan akun pelanggan, mencabut seluruh sesi dan menolak booking/penjualan baru. Refund serta retry pembayaran yang sudah berhasil tetap dapat diproses. Pemulihan mengharuskan login ulang. Nomor telepon profil arsip tetap unik untuk mencegah pengambilalihan akun lewat pendaftaran baru.

Perubahan ini memerlukan migrasi `202610270002_customer_profiles`. Database lama dipertahankan; seluruh profil lama diberi status aktif dan tanggal lahir kosong. Tidak ada seed ulang atau penghapusan data yang diperlukan.
