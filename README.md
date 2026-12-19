# Salon Muslimah Shafwah

Aplikasi kasir dan laporan untuk Salon Muslimah Shafwah, salon khusus wanita. Kasir, reservasi, member, komisi, dan gaji ada di satu tempat, lengkap dengan wawasan bisnis untuk Owner.

Proyek capstone Asah, tim A26-CS082.

![Halaman Kasir dengan dua layanan di keranjang](docs/gambar/kasir.png)

## Masalah dan solusi

| Sebelumnya                                               | Dengan aplikasi ini                                                     |
| -------------------------------------------------------- | ----------------------------------------------------------------------- |
| Transaksi dicatat di buku, lalu direkap manual           | Kasir menghitung total, voucher, dan kembalian; laporan langsung terisi |
| Komisi dan gaji stylist dihitung satu per satu           | Komisi dikunci per transaksi dan masuk ke slip gaji                     |
| Reservasi masuk lewat WhatsApp, Google Maps, dan telepon | Formulir reservasi online dan daftar janji temu per hari                |
| Masa member dan voucher ulang tahun sulit dipantau       | Masa berlaku, pengingat perpanjangan, dan voucher berjalan otomatis     |
| Owner sulit melihat pola penjualan                       | Dashboard dengan tren dan saran berbahasa sehari-hari                   |

## Fitur

**Operasional**

- **Kasir:** katalog menu dan paket, stylist per layanan, pembayaran tunai/QRIS/transfer, struk 58 mm.
- **Reservasi:** beranda publik di `/` dengan daftar harga dan jam kosong, formulir di `/janji-temu`, konfirmasi oleh admin, dan "Mulai Transaksi" langsung ke Kasir.
- **Pelanggan:** riwayat perawatan, keanggotaan dengan masa berlaku, voucher ulang tahun.
- **Tutup Kasir:** hitung uang fisik, selisih, dan koreksi harian.

**Laporan dan keuangan**

- **Dashboard:** omzet, transaksi, metode bayar, kinerja stylist, dan unduh PDF.
- **Wawasan 30 hari:** aturan bisnis dan segmen pelanggan (RFM) dari tim Data Science.
- **Komisi dan Penggajian:** rekap per stylist, kasbon, slip, dan ekspor CSV komisi.

**Kelola**

- **Menu & Harga:** harga tetap, pilihan, atau rentang, beserta tarif komisi.
- **Stylist:** tambah, ubah, dan nonaktifkan.

**Chatbot (opsional):** menjawab pertanyaan pelanggan di halaman reservasi dan mengarahkan ke formulir. Kodenya ada di repo [chatbot-salon](https://github.com/Salon-Muslimah-Shafwah/chatbot-salon).

![Dashboard bulan berjalan dengan omzet, tren harian, dan metode pembayaran](docs/gambar/dashboard.png)

Semua halaman bisa dipakai di HP, tablet, dan laptop.

![Formulir reservasi, Kasir, dan Dashboard di layar HP](docs/gambar/hp.png)

_Semua angka pada gambar adalah data sintetis, bukan data salon._

## Arsitektur

```mermaid
flowchart LR
  U[Browser kasir dan pelanggan] --> W[Caddy: frontend React]
  W -->|/api/v1| B[Backend Express]
  B --> D[(PostgreSQL)]
  B -.->|opsional| C[Chatbot RAG: FastAPI dan ChromaDB]
  C -.-> L[LLM]
```

| Bagian   | Teknologi                                                       |
| -------- | --------------------------------------------------------------- |
| Frontend | React 19, Vite, TypeScript, Tailwind CSS 4, shadcn/ui, Recharts |
| Backend  | Node.js 22, Express 5, TypeScript, Zod, OpenAPI/Swagger         |
| Database | PostgreSQL 18, Prisma 6                                         |
| Chatbot  | Python, FastAPI, ChromaDB                                       |
| Deploy   | Docker Compose, Caddy, Cloudflare Tunnel                        |

## Coba cepat dengan Docker

Semua bagian jalan dengan satu perintah dari folder `deploy/`. Langkah lengkap, termasuk backup, home server, dan akses online, ada di [panduan deploy](deploy/README.md).

## Menjalankan untuk pengembangan

Perlu Node.js 22.18+, npm, dan Docker (atau PostgreSQL 18 sendiri).

1. Pasang dependensi dan salin konfigurasi.

   ```bash
   npm ci
   cp .env.example .env
   cp backend/.env.example backend/.env
   cp frontend/.env.example frontend/.env
   ```

2. Isi `POSTGRES_PASSWORD` di `.env`, lalu samakan password di `DATABASE_URL` pada `backend/.env`.

3. Siapkan database.

   ```bash
   docker compose up -d --wait db
   npm run db:generate
   npm run db:migrate
   ```

4. Isi data awal. Pilih salah satu, setelah mengisi variabelnya di `backend/.env` (kata sandi minimal 12 karakter).

   ```bash
   npm run admin:create   # akun Owner pertama: ADMIN_USERNAME dan ADMIN_PASSWORD
   npm run db:seed        # akun "admin" dan sedikit data contoh: SEED_DEMO_PASSWORD
   ```

   Akun login lain (misalnya untuk kasir atau penguji) ditambah Owner dari aplikasi: klik nama akun → **Kelola akun**. Akun tambahan bisa memakai semua fitur kecuali Kelola akun.

   Keduanya tidak menimpa data yang sudah ada.

5. Jalankan di dua terminal.

   ```bash
   npm run dev            # backend  http://localhost:8080
   npm run dev:frontend   # frontend http://localhost:5173
   ```

Dokumentasi API ada di <http://localhost:8080/docs/>.

## Pemeriksaan

```bash
npm run format:check
npm run lint
npm run typecheck
npm test
npm run build
npm run docs:export      # perbarui backend/docs/openapi.json setelah mengubah API
```

Tes integrasi memerlukan database terpisah dengan nama berakhiran `_test`. Tes ini mengubah admin di database itu, jadi jangan pakai database lain.

```bash
export DATABASE_URL='postgresql://user:password@localhost:5432/shafwah_test?schema=public'
npm run db:migrate
npm run test:integration
psql 'postgresql://user:password@localhost:5432/shafwah_test' -v ON_ERROR_STOP=1 -f backend/tests/database-integrity.sql
```

## Struktur

```
backend/    API, aturan bisnis, migrasi database, dan tes
frontend/   aplikasi web: kasir, laporan, dan formulir reservasi publik
deploy/     Docker Compose, Caddy, dan panduan server
docs/       kamus data, gambar, dan arsip rancangan awal
```

| Dokumen                                                    | Isi                                                     |
| ---------------------------------------------------------- | ------------------------------------------------------- |
| [backend/README.md](backend/README.md)                     | Endpoint, aturan transaksi, voucher, payroll, reservasi |
| [frontend/README.md](frontend/README.md)                   | Struktur kode dan perilaku tiap halaman                 |
| [deploy/README.md](deploy/README.md)                       | Pemasangan, backup, home server, akses online           |
| [docs/database-dictionary.md](docs/database-dictionary.md) | Catatan skema dan batas data historis                   |
| [docs/database-lama.md](docs/database-lama.md)             | Memakai database versi lama atau database sumber        |

## Catatan teknis

- **Login:** satu akun admin. Sesi memakai cookie HttpOnly selama delapan jam. Di production cookie hanya berlaku lewat HTTPS atau `localhost`.
- **Mutasi:** wajib JSON (maksimal 20.000 byte) dari origin `FRONTEND_URL` atau `API_URL`. Browser mengirim Origin otomatis; curl dan Postman perlu mengisinya.
- **Format data:** ID dikirim sebagai string, nominal sebagai angka Rupiah (maksimal dua desimal), tanggal sebagai `YYYY-MM-DD`, dan waktu dengan offset `+07:00`.
- **Transaksi** tidak bisa diubah atau dihapus setelah tersimpan. Harga, voucher, dan komisi dihitung ulang oleh server.

## Batasan saat ini

- Data yang dipakai untuk demo adalah data sintetis. Data historis salon belum diimpor.
- Hanya ada satu akun admin, belum ada login terpisah untuk kasir dan stylist.
- Prakiraan permintaan (forecast) belum tersambung ke aplikasi.
- Pembayaran QRIS dan transfer dicek manual oleh kasir, belum terhubung ke bank.
