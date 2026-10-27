# Panduan proyek Shafwah

Stack yang disepakati: backend Express.js + TypeScript + PostgreSQL/Prisma dalam `backend/`; frontend React + Vite dalam `frontend/`. Frontend sengaja kosong dan dikerjakan anggota tim lain. Gen AI dan Data Science ditunda. Jangan mengembalikan Next.js, backend Go, atau fitur UI tanpa permintaan baru.

- Semua API aplikasi memakai `/api/v1`. Dokumentasikan kontrak dalam OpenAPI melalui `backend/src/openapi.ts` dan perbarui JSON dengan `npm run docs:export`.
- Handler berada di `backend/src/routes.ts`. Validasi request memakai Zod dalam `backend/src/lib/validation.ts`. Aturan bisnis, izin dan transaksi berada di `backend/src/services/`.
- Setiap akses privat wajib memeriksa sesi dan role. Pelanggan hanya datanya sendiri; terapis hanya jadwal miliknya. Jangan kirim passwordHash, token sesi, atau catatan pelanggan kepada role yang tidak berhak.
- Sesi cookie HttpOnly disimpan sebagai hash di PostgreSQL; role dan active dibaca kembali pada setiap request. Mutasi wajib JSON dan origin dalam allowlist.
- Uang memakai integer Rupiah. Hitung ulang harga, diskon, pajak dan poin di server. Transaksi finansial, stok, poin dan audit harus atomik.
- Pertahankan kunci idempotensi, advisory lock, penguncian baris dan constraint interval/ledger pada migrasi SQL yang dilacak. Jangan mengganti migrasi lama atau memakai db push untuk database bersama.
- Gunakan Axios untuk panggilan aplikasi, Zod untuk validasi, npm dengan satu package-lock root. Hindari abstraksi CRUD generik atau lapisan pembungkus Prisma.
- Semua pesan pengguna berbahasa Indonesia; waktu bisnis Asia/Jakarta, timestamp UTC.
- Jangan commit `.env`, password atau data pelanggan. Seed hanya untuk pengembangan. Tes database wajib database dengan suffix `_test`.
- Setelah perubahan: format, typecheck, lint, unit/HTTP tests, build, dan tes integrasi bila database tersedia. Laporkan batas verifikasi dengan jujur.
