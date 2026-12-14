# Memakai database yang sudah ada

Catatan untuk database dari versi aplikasi lama atau database sumber yang sudah memiliki tabel dari [kamus data PDF](shafwah_kamus_data_db.pdf). Pemasangan baru tidak memerlukan halaman ini.

Migrasi `202610270003_pdf_operational_schema` menambahkan tabel operasional PDF, `admin`, `pos_session` dan `pos_audit`. Tabel dan migrasi aplikasi lama dipertahankan agar tidak menghapus data. API sekarang hanya membaca tabel operasional baru. Akun `User`, invoice `Sale`, reservasi, produk, poin dan membership lama tidak otomatis dipindahkan dan tidak dipakai oleh API baru.

Kontrak API berubah ke versi 2: login memakai username; pelanggan memakai `phoneNumber`/`birthDate`; layanan memakai `title`/`prices`; transaksi memakai `customer_transaction` dengan metode `CASH`, `TRANSFER` atau `QRIS`. Endpoint registrasi, reservasi, produk/stok, tier/poin, arsip pelanggan, settings/jam buka dan refund lama dilepas karena PDF tidak menyediakan modelnya. Riwayat di tabel lama tetap tersimpan.

**PDF berisi kamus data, bukan dump 771 transaksi.** Data historis belum diimpor. Jangan menjalankan migrasi pembuatan tabel ini langsung pada database sumber yang sudah memiliki tabel PDF. Gunakan database target terpisah, terapkan migrasi, lalu impor data sumber setelah membandingkan DDL sebenarnya. PDF tidak menjelaskan seluruh constraint, tipe PK, atau format nilai akses akun. Salin hanya satu akun yang dipilih dari `employee` ke `admin(id=1)` bila memakai hash bcrypt sumber; `employee` tidak menjadi tabel login di target. Setel ulang sequence setiap tabel setelah mengimpor ID eksplisit.

Volume Docker yang sudah berisi database `shafwah` tidak otomatis berubah nama ketika `POSTGRES_DB` diganti. Arahkan `DATABASE_URL` ke database yang memang ada atau buat target `shafwah_be` terpisah; jangan hapus volume berisi data.
