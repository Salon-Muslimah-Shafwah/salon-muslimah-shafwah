# Backend POS Shafwah

API Express berada pada `/api/v1`. Instalasi, migrasi dan pembuatan **satu admin** dijelaskan di [README root](../README.md). Swagger tersedia di `/docs/`, spesifikasi di `/openapi.json` dan [docs/openapi.json](docs/openapi.json).

`routes.ts → services/ → Prisma/PostgreSQL`. Input divalidasi Zod di `src/lib/validation.ts`. Login hanya membaca `admin`; `staff` dan `customer` tidak memiliki kredensial. Password bcrypt, token sesi acak disimpan sebagai SHA-256 di `pos_session`, dan akses sesi diperiksa ulang setiap request. Tidak ada endpoint pendaftaran akun. Perubahan password mencabut seluruh sesi.

| Endpoint                                                       | Fungsi                                                          |
| -------------------------------------------------------------- | --------------------------------------------------------------- |
| `POST /auth/login`, `POST /auth/logout`, `GET /auth/session`   | Login username/password dan sesi admin                          |
| `GET/PATCH /me`                                                | Profil admin; tidak pernah mengirim password/hash               |
| `GET/POST /categories`, `PATCH /categories/{id}`               | Kategori treatment                                              |
| `GET/POST /services`, `PATCH /services/{id}`                   | Treatment; `prices` array di API dan string JSON di penyimpanan |
| `GET /catalog`                                                 | Semua kategori, treatment dan paket                             |
| `GET/POST /packages`, `PATCH /packages/{id}`                   | Paket dan komposisi treatment                                   |
| `GET/POST /customers`, `GET/PATCH /customers/{id}`             | Pelanggan tanpa akun login                                      |
| `GET /customers/segments?to=`                                  | Segmen RFM per member (180 hari), sama dengan INS-10/13/14      |
| `GET /customers/{id}/treatments`                               | Riwayat pekerjaan SINGLE/PACKAGE                                |
| `GET /customers/{id}/vouchers`                                 | Voucher dan status pemakaian/kedaluwarsa                        |
| `GET/POST /sales`, `GET /sales/{id}`                           | Transaksi kasir dan item pekerjaan                              |
| `GET/POST /staff`, `PATCH /staff/{id}`                         | Staf/kapster, tanpa akun login                                  |
| `GET /finance`                                                 | Kategori, pengeluaran, recurring, anggaran dan rekonsiliasi     |
| `POST /finance/categories`, `PATCH /finance/categories/{id}`   | Kategori pengeluaran                                            |
| `POST /finance/expenses`                                       | Pengeluaran kas                                                 |
| `POST /finance/budgets`, `PATCH /finance/budgets/{id}`         | Anggaran bulanan                                                |
| `POST /finance/recurring`, `PATCH /finance/recurring/{id}`     | Template tagihan rutin                                          |
| `POST /finance/reconciliations`                                | Rekonsiliasi; server menghitung selisih/status                  |
| `GET/POST /payroll`                                            | Rekap payroll dan daftar pengaturan; POST dihitung server       |
| `GET /payroll/preview?month=`                                  | Pratinjau gaji bulanan per stylist (komisi, hari bertransaksi)  |
| `POST /payroll/settings`, `PATCH /payroll/settings/{id}`       | Konfigurasi payroll staf                                        |
| `POST /payroll/{id}/bonuses`, `POST /payroll/{id}/deductions`  | Bonus/potongan sebelum pembayaran                               |
| `POST /payroll/{id}/pay`                                       | Catat pembayaran dan satu pengeluaran terkait                   |
| `GET/POST /voucher-templates`, `PATCH /voucher-templates/{id}` | Aturan promosi                                                  |
| `POST /vouchers`                                               | Terbitkan voucher dengan snapshot aturan                        |
| `GET /reports`, `GET /export`                                  | Agregasi harian/tren treatment dan CSV                          |
| `GET /audit`                                                   | 100 catatan transaksi/payroll terbaru                           |

`GET /categories` dan `GET /services` adalah katalog publik. Endpoint operasional lain memerlukan admin, kecuali endpoint auth untuk memulai/mengakhiri/membaca sesi. PATCH kategori, layanan, paket, staf, keuangan, konfigurasi payroll dan template voucher menerima seluruh field wajib seperti POST. PATCH pelanggan/admin menerima field yang ingin diubah saja. Field nullable dapat dihapus dengan `null`. Pada PATCH dengan payload lengkap, kirim juga nilai opsional yang ingin dipertahankan; default POST tetap diterapkan.

## Pelanggan dan transaksi

```json
{
  "name": "Nama pelanggan",
  "address": "Bogor",
  "phoneNumber": "081234567890",
  "birthDate": "2000-02-29"
}
```

`birthDate` opsional; kalender tidak valid atau di masa depan ditolak. `visitCount` dan `totalVisitCount` awalnya nol, lalu bertambah sekali per transaksi baru. Karena `last_visit_date` wajib menurut PDF, pelanggan baru diisi waktu pembuatan sampai transaksi pertamanya. Belum ada aturan reset `visitCount` karena periodenya tidak dijelaskan PDF. Nomor telepon tidak diberi constraint unik tambahan yang tidak disebutkan dokumen.

Daftar pelanggan menerima `q`, `birthdayMonth`, `birthdayDay`, `page`, `limit`. `birthdayDay` memerlukan `birthdayMonth`. Daftar transaksi/riwayat treatment menerima `from`, `to`, `page`, `limit`. Hasil berbentuk `{data,total,page,limit}`, default 20 dan maksimal 100. Filter tanggal inklusif menurut tanggal WIB.

```json
{
  "requestKey": "00000000-0000-4000-8000-000000000001",
  "customerId": "1",
  "employeeId": "1",
  "paymentMethod": "CASH",
  "items": [
    { "treatmentType": "SINGLE", "treatmentId": "1", "employeeId": "1" },
    { "treatmentType": "PACKAGE", "treatmentPackageId": "1", "employeeId": "2" }
  ]
}
```

**`employeeId` tetap nama field transaksi PDF dan merujuk `staff.id`, bukan `admin.id`.** Header menyimpan staf utama; setiap item menyimpan staf pelaksana. Semua ID adalah string desimal positif. Tidak ada `quantity`; setiap item adalah satu pekerjaan. Pelanggan harus dipilih, termasuk pelanggan umum yang memang ada pada data sumber.

Harga dihitung server dari katalog. Tarif `Fixed` memerlukan satu harga. `Option` memerlukan pilihan `price` yang terdaftar jika ada lebih dari satu pilihan. `Range` memerlukan `price` di antara minimum dan maksimum. Paket selalu menggunakan harga paket. `TRANSFER`/`QRIS` memerlukan `verified:true`; verifikasi dilakukan admin secara manual. API tidak menerima total transaksi atau diskon buatan klien.

`requestKey` UUID wajib dan harus dipertahankan saat retry. Transaksi, item, pemakaian voucher, penghitung kunjungan dan audit ditulis dalam satu transaksi database. Pengunci mencegah retry/pemakaian voucher bersamaan mencatat dua transaksi. Key sama dengan payload berbeda ditolak. Riwayat transaksi/item/audit dilindungi dari perubahan dan penghapusan. Model PDF tidak menyediakan refund, jadi tidak ada endpoint refund.

## Voucher, payroll dan keuangan

Voucher terbit menyimpan snapshot aturan dan ID treatment/paket yang berlaku. Perubahan template tidak mengubah voucher yang sudah terbit. Pemakaian menguji pemilik, status, masa berlaku, minimum transaksi dan item yang memenuhi syarat. Diskon hanya diterapkan pada item yang memenuhi syarat dan tidak melebihi nilainya.

Pengaturan payroll menyimpan tarif/acuan per staf (satu pengaturan per staf; POST kedua ditolak 409, ubah lewat PATCH). Rekap gaji bulanan dihitung server mengikuti SCRUM-19: **gaji = komisi bulanan + gaji pokok + uang harian × hari kerja + bonus Jumat + bonus target + reward kuartal + bonus lain − potongan/kasbon**. Klien `POST /payroll` hanya mengirim `staffId`, `month` dan `workDays` (dari absen Owner). Server mengambil pengaturan terbaru, menyimpan `dailySalary` sebagai tarif × `workDays` (akumulasi), memberi `targetBonusAmount` hanya bila omzet dikerjakan bulan itu ≥ `targetRevenue` (> 0), memberi reward kuartal pada bulan ke-3/6/9… sejak `quarterlyRewardStartMonth`, dan bonus Jumat flat bila aktif. Komisi bulan itu (aturan rekap komisi) disimpan sebagai baris bonus `Komisi bagi hasil` (judul ini dicadangkan sistem), sehingga gaji yang sudah direkap tidak berubah walau tarif menu diubah. Satu staf hanya punya satu rekap per bulan (409); bulan yang belum dimulai dan staf tanpa pengaturan ditolak (422).

`GET /payroll/preview?month=YYYY-MM` memberi pratinjau per staf aktif (dan staf yang bekerja/direkap bulan itu): pengaturan, item, omzet dikerjakan, komisi, item perlu review, `hariBertransaksi` (hari dengan minimal satu item, saran hari kerja), draf hitungan dan rekap yang sudah ada beserta `total`. Pembayaran memakai rumus total yang sama, mengembalikan payroll yang sama bila diulang dan tidak membuat pengeluaran kedua; payroll dibayar tidak menerima bonus/potongan baru.

Recurring expense menyimpan jadwal dan tidak membayar otomatis. Rekonsiliasi menerima `expectedCash` dari perhitungan saldo pembukaan/pergerakan kas admin, lalu menghitung `difference` dan `MATCH`/`SURPLUS`/`DEFICIT`. Tidak ada asumsi bahwa jumlah penjualan harian adalah saldo laci kas.

`GET /finance` memuat 100 pengeluaran, anggaran dan rekonsiliasi terbaru; `GET /payroll` memuat 100 rekap terbaru. Daftar master dimuat seluruhnya untuk skala salon ini.

## Laporan dan batas historis

`GET /reports?from=2026-04-01&to=2026-05-16` mengagregasi tabel `customer_transaction` menurut tanggal. Default laporan/CSV adalah 30 hari terakhir. Tren treatment mengecualikan kategori teknis 14–19; omzet harian tetap menghitung seluruh transaksi agar sama dengan buku kas. Total item adalah harga sebelum diskon voucher, sementara omzet memakai `actual_price` setelah diskon.

Data buku lama tidak mendukung analisis jam sibuk, retensi/churn/RFM pelanggan, atau market basket. API mengembalikan catatan batas tersebut bersama laporan. Baca [catatan kamus data](../docs/database-dictionary.md).

`GET /reports/insights` menjalankan aturan `src/insights/aturan_insight.json` (SCRUM-21 v1.2). Ambang, template dan status aktif diubah di file itu, bukan di kode. Urutannya peringatan > peluang > info, dan di tingkat yang sama mengikuti urutan aturan di file, maksimal 2 per topik dan 5 total.

- INS-10/13/14 memakai segmen RFM member (`src/services/rfm.ts`), yang mereplikasi notebook SCRUM-24: skor persentil R/F/M 1–5 lalu lima segmen Champions, Loyal, Potensial, At Risk, Tidak Aktif. Datanya kunjungan (tanggal unik) dan belanja item member pada 180 hari terakhir, tanpa Pelanggan Umum dan kategori teknis 14–19.
  - Data per member tersedia di `GET /customers/segments?to=YYYY-MM-DD` (`src/services/segments.ts`). Isinya `from`/`to`, `lookbackDays`, `summary`, dan `members[]`: id, nama, no. HP, segmen, kunjungan terakhir, `recencyDays`, `frequency`, `monetary`, skor R/F/M.
  - Wawasan dan endpoint ini memakai `scoredMembers` yang sama, jadi jumlah per segmen selalu cocok.
  - Route ini didaftarkan sebelum `/customers/:id`.
- INS-12 membandingkan komisi sebagai persen omzet item 30 hari terakhir dengan 3 bulan sebelumnya; paket memakai asumsi 10%.
- INS-08 (prakiraan permintaan) belum dijalankan karena menunggu model forecast SCRUM-28.

## Konfigurasi dan pengujian

| Environment                        | Kegunaan                                                   |
| ---------------------------------- | ---------------------------------------------------------- |
| `DATABASE_URL`                     | URL PostgreSQL target, contoh database `shafwah_be`        |
| `PORT`, `HOST`                     | Default `8080`, `127.0.0.1`                                |
| `FRONTEND_URL`, `API_URL`          | Origin yang diizinkan; default port `5173` dan `8080`      |
| `NODE_ENV`                         | `production` mengaktifkan cookie Secure dan menolak seed   |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD` | Hanya pembuatan admin pertama lewat `npm run admin:create` |
| `SEED_DEMO_PASSWORD`               | Seed pengembangan pada tabel operasional kosong            |

Login admin dibatasi 10 percobaan total per 15 menit. Password baru minimal 12 karakter, maksimal 72 byte UTF-8. CORS tidak memakai wildcard. Header Origin wajib pada mutasi.

Setelah mengubah kontrak, jalankan `npm run docs:export`. Tes memeriksa kesesuaian route, OpenAPI dan artifact. Tes integrasi menguji constraint satu admin, bcrypt/session, transaksi dan retry serentak, voucher snapshot, payroll, laporan, ID besar dan kalender WIB pada database khusus `_test`.
