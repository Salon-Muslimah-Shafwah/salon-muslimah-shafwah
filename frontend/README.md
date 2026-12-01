# Frontend React + Vite

Aplikasi kasir Shafwah POS: **React 19 + Vite + TypeScript**, styling **Tailwind CSS v4 + shadcn/ui** (Radix), routing **React Router**, HTTP **Axios** (`src/lib/api.ts`). Font Plus Jakarta Sans di-self-host lewat `@fontsource-variable`.

Acuan desain: paket SCRUM-6 (`DESIGN.md`, `RESPONSIVE.md`, hasil Google Stitch). Token warnanya dipetakan di `src/index.css`.

## Menjalankan

Dari root repository:

```bash
npm ci
cp frontend/.env.example frontend/.env
npm run dev            # backend :8080 (lihat README root untuk DB & admin)
npm run dev:frontend   # http://localhost:5173
```

Masuk dengan akun admin. Bila memakai `npm run db:seed`, username-nya `admin` dengan password `SEED_DEMO_PASSWORD`. Seed bawaan hanya berisi 1 staf dan 1 treatment; isi katalog lewat API (`POST /categories`, `/services`, `/packages`, `/staff`) agar layar kasir terisi.

Tanpa Docker, PostgreSQL lokal juga bisa dipakai: buat role dan database `shafwah_be`, lalu arahkan `DATABASE_URL` di `backend/.env` ke port 5432.

## Struktur

```
src/
├── components/
│   ├── ui/            # komponen shadcn/ui (button, dialog, sheet, select, command, …)
│   └── layout/        # AppShell, Sidebar (rail md / sidebar lg+), BottomNav (HP), nav.ts
├── features/
│   ├── auth/          # SessionProvider (GET /me), LoginPage (/masuk), RequireAuth
│   └── kasir/         # KasirPage (/kasir): katalog, keranjang multi-stylist, dialog harga
├── hooks/             # useRequest, useMediaQuery, useStoredBoolean
├── lib/               # api (Axios), format (Rupiah/tanggal), errors
└── types/api.ts       # tipe respons backend (ID bigint = string)
```

- **Navigasi.** `components/layout/nav.ts` hanya memuat halaman yang sudah ada. Tambahkan item saat halaman baru selesai, supaya tidak ada tautan mati.
- **Breakpoint** mengikuti Tailwind dan `RESPONSIVE.md`:
  - HP (< 768): bottom nav, keranjang berupa sheet layar penuh.
  - `md` (768): rail ikon, keranjang berupa drawer kanan.
  - `lg` (1024): dua kolom.
  - `xl` (1280+): keranjang 400px, muat di 1366×768 tanpa scroll halaman.
- **Harga.** Aturan harga di `features/kasir/pricing.ts` sama dengan `treatmentPrice` di backend:
  - Tetap: satu harga.
  - Pilihan: pilih salah satu harga.
  - Rentang: nominal min–max.

  Total di layar hanya estimasi. Server menghitung ulang total, voucher, dan diskon saat transaksi dibuat.

## Pemeriksaan

```bash
npm run typecheck -w frontend
npm run lint
npm run format:check
npm run build -w frontend
```

Kontrak API dan contoh payload ada di `http://localhost:8080/docs/` atau `backend/docs/openapi.json`.
