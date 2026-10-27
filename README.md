# Salon Muslimah Shafwah

Backend operasional salon menggunakan **Express.js + TypeScript + PostgreSQL/Prisma**. Frontend berupa **starter React + Vite kosong** untuk dikerjakan terpisah. Tidak ada lagi API Next.js atau backend Go.

```text
backend/
  src/routes.ts          Endpoint /api/v1
  src/services/          Aturan bisnis dan transaksi database
  src/lib/               Schema Zod, aturan murni, hashing password
  src/auth.ts            Sesi cookie yang tersimpan di PostgreSQL
  src/openapi.ts         Spesifikasi OpenAPI dari schema input Zod
  prisma/                Schema, migrasi SQL, seed demo
  docs/openapi.json      Spesifikasi yang dapat diimpor ke Postman/Swagger
  tests/                 Tes HTTP, aturan bisnis, dan integrasi database
frontend/
  src/App.tsx            Komponen kosong
  src/lib/api.ts         Axios dengan base URL dan credentials
```

## Menjalankan proyek

Memerlukan Node.js **22.18+**, npm, serta PostgreSQL. Docker Compose tersedia untuk database lokal.

```bash
npm ci
cp .env.example .env
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Isi `POSTGRES_PASSWORD` pada `.env` root. Samakan password tersebut dengan `DATABASE_URL` pada `backend/.env`. Isi `SEED_DEMO_PASSWORD` dengan minimal 12 karakter jika akan memakai data demo.

```bash
docker compose up -d --wait db
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev
```

Backend: **http://localhost:8080**. Swagger UI: **http://localhost:8080/docs**. Spesifikasi: **http://localhost:8080/openapi.json**.

Jika memakai PostgreSQL sendiri, arahkan `DATABASE_URL` ke database tersebut dan lewati perintah Docker. Migrasi lama dipertahankan dan hanya ditambah tabel sesi; database yang sudah ada tidak perlu dihapus atau di-seed ulang. Gunakan `db:migrate`, bukan `prisma db push`, agar constraint transaksi dan ledger tetap diterapkan.

Starter frontend dapat dijalankan di terminal kedua:

```bash
npm run dev:frontend
```

Buka **http://localhost:5173**. Halamannya memang kosong sesuai pembagian kerja. Referensi desain lama tersedia di `docs/design.md` dan `docs/dashboard.md`.

## Integrasi frontend

Gunakan Axios dari `frontend/src/lib/api.ts` untuk memanggil `/api/v1/...`. Instance sudah mengaktifkan `withCredentials: true` agar cookie sesi dikirim.

```ts
import { api } from "./lib/api";

await api.post("/auth/login", { email, password });
const { data: profile } = await api.get("/me");
await api.post("/auth/logout", {});
```

`FRONTEND_URL` pada backend harus cocok dengan origin frontend, termasuk protokol dan port. Gunakan `localhost` secara konsisten. `API_URL` mengizinkan origin backend sendiri untuk fitur Try it out di Swagger UI. Jangan menyetel allowlist CORS ke `*`.

Cookie bersifat HttpOnly, berlaku delapan jam, dan dapat dicabut saat logout. Password lama tetap memakai scrypt dan akun yang sudah ada tetap dapat digunakan. Sesi Auth.js lama tidak dipindahkan; pengguna masuk kembali. Pada production gunakan HTTPS, `NODE_ENV=production`, dan frontend/backend pada site yang sama agar cookie `SameSite=Lax` bekerja.

Dokumentasi request/response, izin role, query, contoh payload, serta kode error ada di [OpenAPI](backend/docs/openapi.json). Schema input terdapat di `backend/src/lib/validation.ts`; semua validasi tetap dilakukan backend. Mutasi menerima JSON maksimal 20.000 byte dan memerlukan header Origin yang diizinkan. Browser mengirim header tersebut otomatis; klien seperti curl/Postman perlu mengisinya.

## Fitur backend

- Pendaftaran, login/logout, sesi, profil pelanggan, membership, saldo dan ledger poin.
- CRUD member, arsip/pemulihan akun, tanggal lahir, filter ulang tahun/tier, dan riwayat treatment per member dengan paginasi.
- Layanan publik, kategori, informasi salon, katalog operasional, pelanggan walk-in dan pencarian.
- Ketersediaan terapis, reservasi, penjadwalan ulang, pembatalan dan progres perawatan.
- POS layanan/produk, pembayaran tunai atau transfer/QRIS manual, invoice, riwayat transaksi dan refund penuh.
- Pengelolaan layanan/produk, penyesuaian stok, staf dan shift, tier, pengaturan, jam buka dan audit.
- Laporan pembayaran 30 hari dan ekspor CSV. Penjualan dan refund dilaporkan terpisah.

Hak akses diperiksa di backend: OWNER mengelola seluruh salon; ADMIN/CASHIER menjalankan operasional; STAFF/THERAPIST hanya jadwal yang ditugaskan; CUSTOMER hanya data miliknya. Harga modal produk hanya diberikan kepada OWNER. Semua nominal disimpan sebagai integer Rupiah; timestamp disimpan UTC dan aturan jadwal menggunakan WIB.

Pembayaran, stok, poin, dan audit dijalankan dalam transaksi. Advisory lock dan kunci request UUID menjaga idempotensi; constraint PostgreSQL mencegah interval terapis bentrok. Ledger tidak dapat diubah/dihapus. Refund ditolak jika pembalikan poin membuat saldo negatif.

Gen AI dan integrasi Data Science **ditunda** sesuai pembagian kerja. Belum ada endpoint yang mengklaim fitur tersebut. Frontend, reset password, verifikasi email, penggabungan profil walk-in, refund sebagian, serta UI cuti/libur belum dibuat.

Pencocokan mutasi bank dan setup/deployment server ditunda sesuai arahan terbaru. Pembayaran transfer/QRIS tetap diverifikasi manual; belum ada integrasi rekening bank atau deployment publik.

API member menggunakan `/api/v1/customers`. Respons daftar sekarang berupa `{data,total,page,limit}`. Tanggal lahir menggunakan `YYYY-MM-DD` atau `null`; tanggal lahir lama yang belum diisi tetap `null`. Lihat [panduan API member](backend/README.md#member-dan-riwayat-treatment) dan OpenAPI untuk query serta hak aksesnya. Jalankan `npm run db:generate` dan `npm run db:migrate` sebelum menggunakan kolom profil baru.

## Data demo

- Owner: `owner@shafwah.example`
- Pelanggan: `pelanggan1@shafwah.example`
- Password: nilai `SEED_DEMO_PASSWORD` saat seed pertama.

Seed hanya untuk pengembangan, tidak menghapus data lama, dan ditolak jika database sudah bukan mode demo. Mengubah `SEED_DEMO_PASSWORD` lalu seed ulang tidak mengganti password akun yang sudah ada. Jangan commit file `.env` atau menggunakan data demo untuk operasional nyata.

## Perintah dan pemeriksaan

```bash
npm run dev                 # backend development
npm run dev:frontend        # frontend Vite kosong
npm run build               # build kedua aplikasi
npm start                   # backend dari backend/dist
npm run typecheck
npm run lint
npm run format:check
npm test                    # aturan bisnis, HTTP, OpenAPI
npm run docs:export         # perbarui backend/docs/openapi.json
npm run db:validate
```

Tes integrasi wajib memakai database terpisah dengan nama berakhiran `_test`:

```bash
DATABASE_URL='postgresql://user:password@localhost:5432/shafwah_test?schema=public' npm run db:migrate
DATABASE_URL='postgresql://user:password@localhost:5432/shafwah_test?schema=public' npm run test:integration
psql 'postgresql://user:password@localhost:5432/shafwah_test' -v ON_ERROR_STOP=1 -f backend/tests/database-integrity.sql
```

Tes SQL memakai transaksi yang di-rollback. Tes integrasi membuat fixture unik dan meninggalkannya di database uji. Jangan gunakan database operasional untuk pengujian.
