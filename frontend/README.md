# Frontend React + Vite

Starter TypeScript kosong untuk tim frontend. `src/App.tsx` mengembalikan `null`; belum ada halaman, routing, styling, atau fitur salon.

Dari root repository:

```bash
npm ci
cp frontend/.env.example frontend/.env
npm run dev:frontend
```

Buka `http://localhost:5173`. Backend dijalankan terpisah dengan `npm run dev` dan menerima request dari origin tersebut.

Gunakan instance Axios di `src/lib/api.ts`; base URL default `http://localhost:8080/api/v1`, timeout 15 detik, dan `withCredentials: true`. Semua akses database, validasi, izin, dan transaksi dilakukan backend.

Kontrak API dan contoh payload ada di `http://localhost:8080/docs/` atau file `backend/docs/openapi.json`. Gen AI/Data Science dikerjakan pada tahap terpisah.
