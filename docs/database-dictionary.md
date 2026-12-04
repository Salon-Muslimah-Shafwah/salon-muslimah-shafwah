# Skema operasional dari kamus data Shafwah

Sumber: [shafwah_kamus_data_db.pdf](shafwah_kamus_data_db.pdf), 10 halaman, PostgreSQL `shafwah_be`. Backend menggunakan nama tabel/kolom snake_case melalui `@@map`/`@map` Prisma, dengan atribut API camelCase.

Perubahan yang diminta: `employee` diganti `admin`, maksimal satu akun dengan ID `1`. `staff` tetap menyimpan kapster dan tidak menjadi akun login. Field `employee_id` pada header dan item transaksi tetap merujuk `staff.id`, sesuai PDF. Hak akses akun tidak lagi memakai `access_role` atau `role` karena hanya ada admin tunggal.

| Kluster           | Tabel operasional                                                                                                                                                    |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Transaksi         | `customer_transaction`, `customer_transaction_item`                                                                                                                  |
| Katalog           | `treatment`, `treatment_category`, `treatment_package`, `treatment_package_items`                                                                                    |
| Pelanggan         | `customer`                                                                                                                                                           |
| Staf/payroll/akun | `staff`, `admin`, `staff_payroll`, `staff_payroll_setting`, `staff_payroll_bonus`, `staff_payroll_deduction`                                                         |
| Keuangan          | `finance_expense`, `finance_category`, `recurring_expense`, `monthly_budget`, `cash_reconciliation`                                                                  |
| Voucher           | `voucher_template`, `voucher_template_treatment_ids`, `voucher_template_package_ids`, `member_voucher`, `member_voucher_treatment_ids`, `member_voucher_package_ids` |

Ada 24 tabel domain termasuk pengganti `admin`. Dua tabel aplikasi tambahan, `pos_session` dan `pos_audit`, menyediakan sesi dan idempotensi/audit. `RateLimit` lama digunakan kembali. Model/tabel aplikasi lama tetap dikelola Prisma untuk mempertahankan data, tetapi tidak menjadi sumber API operasional.

## Pemetaan dan asumsi

- Seluruh kolom domain mengikuti tipe/nullability PDF. ID identity dipilih `bigint` berdasarkan tipe kolom FK yang dijelaskan PDF; ukuran PK sebenarnya tidak dicantumkan. Lima junction table menggunakan primary key gabungan pasangan ID agar dapat dikelola Prisma. PDF tidak mencantumkan constraint uniknya secara eksplisit.
- `double precision` dipertahankan untuk nominal. API membatasi input baru sampai dua desimal dan 2 miliar Rupiah per komponen/transaksi, serta menghitung penjumlahan melalui integer satuan 0,01 Rupiah. Data lama tidak dikonversi menjadi integer.
- `treatment.prices` tetap `text` berisi JSON array; API menerima array untuk penulisan dan menguraikannya pada seluruh respons. Tarif/komisi string dipertahankan, bukan enum PostgreSQL baru.
- `timestamp`/`timestamp(6)` domain diperlakukan sebagai jam dinding WIB. Tidak ada konversi nilai historis ke zona lain. Kolom `date` tetap tanggal kalender. Waktu kedaluwarsa sesi dan waktu audit aplikasi adalah instan UTC terpisah.
- `finance_category.category_id` dan snapshot kategori pengeluaran tetap string. Backend tidak membuat FK ke `finance_category.id` bigint. `staff_payroll.finance_expense_id` tetap scalar karena daftar FK PDF tidak menetapkan constraint-nya; pembayaran API mengisinya secara atomik.
- Skema baru menambah constraint `admin(id = 1)`, indeks pencarian operasional, dan proteksi histori transaksi/item/audit. Tidak ada tabel lama yang dihapus atau diubah namanya oleh migrasi.

## Data historis

PDF melaporkan 771 transaksi/item pada 1 April–16 Mei 2026, omzet Rp47.441.100, tetapi tidak menyertakan baris transaksinya. Angka itu merupakan keterangan sumber dan tidak dibuat sebagai seed/fixture aplikasi.

Jam data buku lama adalah jam input batch. Pelanggan umum/dummy tidak mewakili identitas pelanggan individual. Satu transaksi merepresentasikan satu pekerjaan staf. Karena itu laporan hanya memakai tanggal; tidak menyajikan peak hours, retensi/churn/RFM, atau market basket. Pengecualiannya adalah segmen RFM untuk wawasan dashboard: segmen ini hanya memakai transaksi member yang tercatat lewat aplikasi, tanpa Pelanggan Umum dan tanpa entri teknis buku lama.

Treatment kategori 14–19 merupakan entri teknis "Transaksi Buku". Tren menu mengecualikannya, sedangkan omzet harian tetap mencakup transaksi tersebut. Data kosong pada voucher, budget dan rekonsiliasi tidak diisi dengan data historis rekaan.

Bagian SQL 5.1 dan 5.2 PDF berisi query agregasi harian yang sama meskipun judul 5.1 menyebut dataset denormalisasi. Implementasi laporan memperlakukannya sebagai agregasi harian; detail transaksi disediakan API `/sales` dan riwayat pelanggan.

## Memindahkan data sumber

Kamus data bukan pengganti DDL/dump. Migrasi ini ditujukan untuk database target proyek yang belum memiliki tabel snake_case tersebut. Jangan menerapkan langsung di database sumber `shafwah_be` yang tabelnya sudah ada.

Sebelum impor nyata, cocokkan DDL, tipe identity, FK, nilai `price_type`, serta zona waktu sumber. Impor baris ke tabel target dengan ID asli dan setel ulang sequence supaya penulisan berikutnya tidak berbenturan. Pilih satu akun sumber untuk dipindah ke `admin` ID `1`; pertahankan hash bcrypt jika kompatibel. Tabel `employee` sumber tidak disalin sebagai kumpulan akun target. Data aplikasi lama (`User`, `Sale`, dan lainnya) tidak otomatis diterjemahkan karena model diskon/pajak/produk/reservasinya berbeda.
