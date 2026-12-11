# Salon Muslimah Shafwah

Backend POS **Express + TypeScript + PostgreSQL/Prisma** menggunakan skema `shafwah_be` dari [kamus data PDF](docs/shafwah_kamus_data_db.pdf). Frontend tetap starter React + Vite kosong.

Ada **satu akun admin** yang dapat login. Tabel `admin` menggantikan `employee` pada PDF. Staf/kapster berada di `staff` dan pelanggan berada di `customer`; keduanya tidak memiliki akun login. Constraint database membatasi `admin` ke satu baris dengan ID `1`.

## Menjalankan

Memerlukan Node.js 22.18+, npm dan PostgreSQL 18. Untuk database baru:

```bash
npm ci
cp .env.example .env
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Isi `POSTGRES_PASSWORD` pada `.env` root. Samakan password dengan `DATABASE_URL` di `backend/.env`; contoh memakai database `shafwah_be` pada port `55432`.

```bash
docker compose up -d --wait db
npm run db:generate
npm run db:migrate
```

Untuk membuat admin awal, isi `ADMIN_USERNAME` dan `ADMIN_PASSWORD` di `backend/.env`. Password minimal 12 karakter dan maksimal 72 byte UTF-8. Nilainya tidak dikirim ke output terminal.

```bash
npm run admin:create
npm run dev
```

Perintah `admin:create` gagal jika admin sudah ada, sehingga tidak menimpa kredensial. Profil dan password dapat diubah lewat `PATCH /api/v1/me` setelah login. Mengubah password mencabut semua sesi, termasuk sesi saat ini. Tidak ada registrasi publik atau endpoint penambahan akun lain.

Backend: **http://localhost:8080**. Swagger: **http://localhost:8080/docs/**. OpenAPI: **http://localhost:8080/openapi.json**.

Untuk mencoba data pengembangan, gunakan `npm run db:seed` **sebagai pengganti** `admin:create` pada tabel operasional yang masih kosong. Isi `SEED_DEMO_PASSWORD` lebih dahulu. Seed membuat admin dengan username `admin`, satu staf, pelanggan dan treatment contoh; tidak membuat transaksi historis. Seed menolak production dan tidak menimpa data yang sudah ada.

Frontend dapat dijalankan terpisah dengan `npm run dev:frontend`, kemudian buka **http://localhost:5173**.

## Integrasi frontend

Gunakan Axios dari `frontend/src/lib/api.ts`; `withCredentials: true` sudah diaktifkan.

```ts
import { api } from "./lib/api";

await api.post("/auth/login", { username, password });
const { data: admin } = await api.get("/me");
await api.post("/auth/logout", {});
```

Cookie HttpOnly berlaku delapan jam. Set `FRONTEND_URL` dan `API_URL` sesuai origin yang dipakai. Mutasi wajib JSON maksimal 20.000 byte serta header Origin yang diizinkan. Browser mengirim Origin otomatis; curl/Postman perlu mengisinya. Gunakan HTTPS dan `NODE_ENV=production` untuk cookie Secure.

ID `bigint` dikirim sebagai **string desimal**. Nominal berupa angka Rupiah hingga dua desimal; hitungan transaksi memakai satuan 0,01 Rupiah agar penjumlahan tepat. PostgreSQL tetap memakai `double precision` sesuai PDF. Timestamp operasional disimpan sebagai waktu lokal WIB dalam `timestamp without time zone`, lalu dikirim dengan offset `+07:00`. Tanggal kalender dikirim sebagai `YYYY-MM-DD`.

API mencakup kategori, treatment dan paket; pelanggan dan riwayat treatment; staf; transaksi beserta voucher; payroll; pengeluaran, kategori keuangan, recurring expense, anggaran dan rekonsiliasi; laporan harian dan ekspor CSV. Lihat [panduan backend](backend/README.md) dan [catatan skema](docs/database-dictionary.md).

## Deploy

Seluruh aplikasi (database, backend, web, dan chatbot opsional) dijalankan dengan Docker Compose dari folder `deploy/`. Langkah pasang, backup, dan pindah ke server ada di [panduan deploy](deploy/README.md).

## Database yang sudah ada

Migrasi `202610270003_pdf_operational_schema` menambahkan tabel operasional PDF, `admin`, `pos_session` dan `pos_audit`. Tabel dan migrasi aplikasi lama dipertahankan agar tidak menghapus data. API sekarang hanya membaca tabel operasional baru. Akun `User`, invoice `Sale`, reservasi, produk, poin dan membership lama tidak otomatis dipindahkan dan tidak dipakai oleh API baru.

Kontrak API berubah ke versi 2: login memakai username; pelanggan memakai `phoneNumber`/`birthDate`; layanan memakai `title`/`prices`; transaksi memakai `customer_transaction` dengan metode `CASH`, `TRANSFER` atau `QRIS`. Endpoint registrasi, reservasi, produk/stok, tier/poin, arsip pelanggan, settings/jam buka dan refund lama dilepas karena PDF tidak menyediakan modelnya. Riwayat di tabel lama tetap tersimpan.

**PDF berisi kamus data, bukan dump 771 transaksi.** Data historis belum diimpor. Jangan menjalankan migrasi pembuatan tabel ini langsung pada database sumber yang sudah memiliki tabel PDF. Gunakan database target terpisah, terapkan migrasi, lalu impor data sumber setelah membandingkan DDL sebenarnya. PDF tidak menjelaskan seluruh constraint, tipe PK, atau format nilai akses akun. Salin hanya satu akun yang dipilih dari `employee` ke `admin(id=1)` bila memakai hash bcrypt sumber; `employee` tidak menjadi tabel login di target. Setel ulang sequence setiap tabel setelah mengimpor ID eksplisit.

Volume Docker yang sudah berisi database `shafwah` tidak otomatis berubah nama ketika `POSTGRES_DB` diganti. Arahkan `DATABASE_URL` ke database yang memang ada atau buat target `shafwah_be` terpisah; jangan hapus volume berisi data.

## Pemeriksaan

```bash
npm run typecheck
npm run lint
npm run format:check
npm test
npm run build
npm run db:validate
npm run docs:export
```

Tes integrasi memerlukan database terpisah dengan nama berakhiran `_test`:

```bash
DATABASE_URL='postgresql://user:password@localhost:5432/shafwah_test?schema=public' npm run db:migrate
DATABASE_URL='postgresql://user:password@localhost:5432/shafwah_test?schema=public' npm run test:integration
psql 'postgresql://user:password@localhost:5432/shafwah_test' -v ON_ERROR_STOP=1 -f backend/tests/database-integrity.sql
```

Tes integrasi membuat fixture unik dan memperbarui **admin tunggal pada database uji**. Jangan gunakan database operasional. Tes SQL di-rollback. Model prediktif (forecast) dan pencocokan bank otomatis belum dikerjakan.
