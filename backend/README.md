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
