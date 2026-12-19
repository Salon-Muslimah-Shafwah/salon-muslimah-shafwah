# Backend POS Shafwah

API Express berada pada `/api/v1`. Instalasi, migrasi dan pembuatan **akun Owner pertama** dijelaskan di [README root](../README.md). Swagger tersedia di `/docs/`, spesifikasi di `/openapi.json` dan [docs/openapi.json](docs/openapi.json).

**Akun login.** Tabel `admin` bisa berisi banyak akun. Akun id 1 (`is_owner`) adalah Owner; hanya Owner yang boleh memanggil `GET/POST /admins` dan `PATCH /admins/:id` (tambah akun, reset kata sandi, aktif/nonaktif). Akun lain memakai semua fitur lain. Akun tidak dihapus karena dirujuk `pos_audit`; akun nonaktif ditolak saat login dan sesinya dicabut. Username unik.

`routes.ts → services/ → Prisma/PostgreSQL`. Input divalidasi Zod di `src/lib/validation.ts`. Login hanya membaca `admin`; `staff` dan `customer` tidak memiliki kredensial. Password bcrypt, token sesi acak disimpan sebagai SHA-256 di `pos_session`, dan akses sesi diperiksa ulang setiap request. Tidak ada endpoint pendaftaran akun. Perubahan password mencabut seluruh sesi. `PATCH /me` mewajibkan `currentPassword` bila `username` atau `password` diubah; salah → 422 (sesi tetap berlaku), maksimal 10 percobaan per 15 menit.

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
| `POST/DELETE /customers/{id}/membership`                       | Jadikan member (atau mulai lagi) / akhiri keanggotaan           |
| `POST /customers/{id}/membership/renew`                        | Perpanjang member yang masih berlaku                            |
| `GET/PATCH /membership/settings`                               | Lama masa member (bulan)                                        |
| `GET/POST /customers/{id}/birthday-voucher`                    | Status dan penerbitan voucher ulang tahun member                |
| `GET/POST /sales`, `GET /sales/{id}`                           | Transaksi kasir dan item pekerjaan                              |
| `GET/POST /staff`, `PATCH /staff/{id}`                         | Staf/kapster, tanpa akun login                                  |
| `GET /public/appointment-options`, `POST /public/appointments` | Formulir reservasi publik (tanpa login)                         |
| `GET/POST /public/chat`                                        | Chatbot salon di halaman publik (diteruskan ke chatbot-salon)   |
| `POST /chat`                                                   | Chatbot yang sama untuk kasir yang sudah login                  |
| `GET/POST /appointments`, `GET /appointments/{id}`             | Daftar reservasi per tanggal dan pencatatan oleh kasir          |
| `GET /appointments/calendar?month=`                            | Jumlah reservasi per hari dalam sebulan                         |
| `PATCH /appointments/{id}/status`                              | Konfirmasi atau batalkan reservasi (alasan wajib)               |
| `GET /whatsapp`, `GET /whatsapp/qr`                            | Status WhatsApp otomatis dan QR untuk menghubungkan nomor       |
| `POST /whatsapp/connect`, `POST /whatsapp/disconnect`          | Hubungkan atau keluarkan nomor pengirim                         |
| `PATCH /whatsapp/settings`, `POST /whatsapp/test`              | Jenis pesan, jam pengingat, dan pesan uji                       |
| `GET /whatsapp/messages`, `POST /whatsapp/messages/{id}/retry` | Riwayat pesan dan kirim ulang                                   |
| `GET /finance`                                                 | Kategori, pengeluaran, recurring, anggaran dan rekonsiliasi     |
| `POST /finance/categories`, `PATCH /finance/categories/{id}`   | Kategori pengeluaran                                            |
| `POST /finance/expenses`                                       | Pengeluaran kas                                                 |
| `POST /finance/budgets`, `PATCH /finance/budgets/{id}`         | Anggaran bulanan                                                |
| `POST /finance/recurring`, `PATCH /finance/recurring/{id}`     | Template tagihan rutin                                          |
| `POST /finance/reconciliations`                                | Rekonsiliasi; server menghitung selisih/status                  |
| `GET/POST /cash-closings`, `PATCH /cash-closings/{id}`         | Tutup kasir harian: ringkasan, simpan sekali per hari, koreksi  |
| `GET/POST /payroll`                                            | Rekap payroll dan daftar pengaturan; POST dihitung server       |
| `GET /payroll/preview?month=`                                  | Pratinjau gaji bulanan per stylist (komisi, hari bertransaksi)  |
| `POST /payroll/settings`, `PATCH /payroll/settings/{id}`       | Konfigurasi payroll staf                                        |
| `POST /payroll/{id}/bonuses`, `POST /payroll/{id}/deductions`  | Bonus/potongan sebelum pembayaran                               |
| `POST /payroll/{id}/pay`                                       | Catat pembayaran dan satu pengeluaran terkait                   |
| `GET/POST /voucher-templates`, `PATCH /voucher-templates/{id}` | Aturan promosi                                                  |
| `POST /vouchers`                                               | Terbitkan voucher dengan snapshot aturan                        |
| `GET /reports`, `GET /export`                                  | Agregasi harian/tren treatment dan CSV                          |
| `GET /audit`                                                   | 100 catatan transaksi/payroll terbaru                           |

`GET /categories`, `GET /services` dan dua endpoint `/public/…` reservasi bisa diakses tanpa login. Endpoint operasional lain memerlukan admin, kecuali endpoint auth untuk memulai/mengakhiri/membaca sesi. PATCH kategori, layanan, paket, staf, keuangan, konfigurasi payroll dan template voucher menerima seluruh field wajib seperti POST. PATCH pelanggan/admin menerima field yang ingin diubah saja. Field nullable dapat dihapus dengan `null`. Pada PATCH dengan payload lengkap, kirim juga nilai opsional yang ingin dipertahankan; default POST tetap diterapkan.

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

Daftar pelanggan menerima `q`, `member` (`true`/`false`), `membership` (`active`/`expiring`/`expired`/`none`), `birthdayMonth`, `birthdayDay`, `page`, `limit`. `birthdayDay` memerlukan `birthdayMonth`. Daftar transaksi/riwayat treatment menerima `from`, `to`, `page`, `limit`. Hasil berbentuk `{data,total,page,limit}`, default 20 dan maksimal 100. Filter tanggal inklusif menurut tanggal WIB.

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

**Tarif komisi dibekukan per item.** Saat transaksi dibuat, setiap item menyimpan `commission_percent`: tarif menu untuk `SINGLE`, dan tarif paket R-02 (10%) untuk `PACKAGE`. Rekap komisi, dashboard, ekspor CSV dan snapshot gaji memakai angka ini, sehingga mengubah tarif menu (`PATCH /services/:id`) hanya berlaku untuk transaksi berikutnya. Item yang menunya belum bertarif tersimpan `NULL` (R-05, "perlu review") dan mengikuti tarif menu saat ini sampai Owner mengisinya. Migrasi `202612030001_item_commission_percent` mengisi item lama dengan tarif yang berlaku saat migrasi, jadi total rekap tidak berubah; trigger append-only `customer_transaction_item` hanya dimatikan selama `UPDATE` itu di dalam migrasi yang sama, dan `tests/database-integrity.sql` memastikan trigger aktif kembali.

`requestKey` UUID wajib dan harus dipertahankan saat retry. Transaksi, item, pemakaian voucher, penghitung kunjungan dan audit ditulis dalam satu transaksi database. Pengunci mencegah retry/pemakaian voucher bersamaan mencatat dua transaksi. Key sama dengan payload berbeda ditolak. Riwayat transaksi/item/audit dilindungi dari perubahan dan penghapusan. Model PDF tidak menyediakan refund, jadi tidak ada endpoint refund.

## Reservasi janji temu

Tabel baru `appointment` dan `appointment_item` (migrasi `202612040001_appointments`). Model lama `Reservation` dari aplikasi sebelumnya tidak dipakai. Kode tampilan `RSV-0012` dibentuk dari id, tanpa kolom tersendiri.

**Alur status.**

- Formulir publik dan chatbot masuk sebagai `NEW`.
- Kasir mengonfirmasi (`CONFIRMED`); pelanggan dikabari lewat WhatsApp, otomatis bila gateway aktif.
- Saat transaksi dibuat dengan `appointmentId`, reservasi menjadi `DONE`.
- `NEW`/`CONFIRMED` bisa dibatalkan (`CANCELLED`) dengan alasan wajib.
- Constraint database menjaga bahwa `DONE` ⇔ `transaction_id` terisi dan `CANCELLED` ⇔ `cancel_reason` terisi.
- Mengirim status yang sama lagi tidak mengubah apa pun. Mengubah reservasi `DONE`/`CANCELLED` ditolak 409.

**Formulir publik** (`POST /public/appointments`). Pemeriksaan Origin + JSON tetap berlaku seperti mutasi lain.

- `consent: true` wajib; `source` hanya `FORM` atau `CHATBOT`.
- Tanggal hari ini sampai +30 hari (WIB).
- Jam dalam `APPOINTMENT_SLOTS` (`lib/rules.ts`): `09:00`–`17:00` per jam, Jumat mulai `10:00` (dikonfirmasi Owner 2026-12-14).
- Hari ini, paling lambat **1 jam sebelum jamnya** (`PUBLIC_LEAD_MINUTES`): pukul 10.23 jam 11.00 sudah tertutup, yang terdekat jam 12.00. Jam yang lewat atau terlalu dekat ditolak 409. Kasir tidak dibatasi.
- Jam yang penuh, ditutup, atau stylist pilihannya sudah ada janji ditolak 409 (lihat Jadwal di bawah).
- Menu, paket dan stylist harus aktif (422).
- Nomor dinormalisasi ke `08…`. Bila tepat satu pelanggan memakai nomor yang sama (format apa pun), `customer_id` ditautkan.
- Respons hanya ringkasan (kode, nama, tanggal, jam, judul layanan, nama stylist). Status member dan id internal tidak dikirim balik.
- `GET /public/appointment-options` memberi kategori, menu dan paket aktif (tanpa tarif komisi), stylist aktif (id dan nama), slot, `today`, `now` dan `lastDate`.

**Jadwal** (`src/services/schedule.ts`, aturan murni di `lib/schedule-rules.ts`).

- Kuota reservasi per jam ada di `appointment_setting` (satu baris, awal 3, dikonfirmasi Owner 2026-12-14). Yang dihitung: NEW, CONFIRMED, dan DONE; yang dibatalkan membebaskan tempatnya. Booking 10.15 atau 10.45 memakai kuota jam 10.00, dan satu reservasi memakai satu jam karena lama treatment belum tercatat.
- `appointment_closure` menyimpan tanggal (`closed_time` kosong) atau jam yang ditutup. Menutup tidak membatalkan reservasi yang sudah ada.
- Pengecekan dan penyimpanan berjalan di transaksi yang sama dengan kunci per tanggal, jadi dua pelanggan tidak bisa mengambil tempat terakhir bersamaan.
- Kuota dan penutupan hanya membatasi formulir publik. Kasir tetap boleh; peringatannya ada di layar.
- `GET /public/appointment-availability?month=` hanya mengirim status tiap jam dan id stylist yang sibuk, tanpa nama, jumlah, kuota, atau alasan tutup. `GET /appointments/availability` untuk kasir menambahkan jumlahnya.
- `PATCH /appointments/:id` memindahkan tanggal, jam, atau stylist selama statusnya masih NEW/CONFIRMED.
- Pindah jadwal, perubahan kuota, dan buka/tutup dicatat di `pos_audit` (`APPOINTMENT_*`).

**Chatbot** (`/public/chat` untuk pelanggan, `/chat` untuk kasir, `src/services/chatbot.ts`). Jembatan ke layanan RAG repo `chatbot-salon`, supaya token chatbot tidak pernah sampai ke browser.

- Diaktifkan dengan `CHATBOT_URL` (alamat layanan chatbot) dan `CHATBOT_TOKEN` (`API_ACCESS_TOKEN` milik chatbot). Bila salah satu kosong, `GET` mengembalikan `{ enabled: false }` dan `POST` 503.
- `POST { message, sessionId }` (pesan 1–1.000 karakter, UUID sesi opsional) diteruskan ke `POST {CHATBOT_URL}/api/chat` dengan Bearer token dan `session_id` yang dipisahkan untuk pelanggan/kasir. Klien lama tanpa ID mendapat sesi baru per pesan. Batas waktu `CHATBOT_TIMEOUT_MS` (default 20 detik). Respons ke klien hanya `{ answer, reservation }`; sumber dokumen dan tautan WhatsApp dari chatbot tidak diteruskan. `reservation: true` bila chatbot menawarkan form reservasi atau pengguna meminta reservasi, dan frontend mengarahkannya ke formulir `/janji-temu` (sumber `CHATBOT`).
- Chatbot error, jawaban tidak dikenal, atau timeout → 502. Isi pesan pelanggan tidak dicatat di log.
- Rate limit publik 30 pesan per IP per 15 menit, dihitung sebelum validasi.
- `POST /chat` wajib login dan memakai kontrak yang sama. Kuotanya 60 pesan per akun per 15 menit, terpisah dari kuota publik supaya kasir dan pelanggan di WiFi salon tidak saling menghabiskan jatah.

**Reverse proxy.** `TRUST_PROXY` (mis. `1`) diteruskan ke `app.set("trust proxy")`, supaya rate limit login, formulir publik dan chatbot memakai IP asli dari `X-Forwarded-For`. Biarkan kosong bila backend diakses langsung. Login dibatasi 10 percobaan per IP per 15 menit. Di `deploy/`, Caddy mengirim tepat satu IP (pengunjung asli, juga di belakang Cloudflare Tunnel), jadi nilainya `1`.

**Batas penyalahgunaan.**

- 10 permintaan per IP per 15 menit, dihitung sebelum validasi (429).
- Reservasi aktif dengan nomor, tanggal dan jam yang sama ditolak 409.
- Maksimal 3 reservasi aktif mendatang per nomor (409).
- IP diambil dari `req.ip`. Di belakang reverse proxy, isi `TRUST_PROXY` (lihat di atas); tanpa itu semua pelanggan terbaca sebagai satu IP dan berbagi batas yang sama.

**Kasir** (login).

- `POST /appointments` untuk janji dari WhatsApp, Google Maps atau telepon (`WHATSAPP`/`GOOGLE_MAPS`/`PHONE`). Langsung `CONFIRMED`, tanggal sampai +90 hari, jam `07:00`–`20:45` kelipatan 15 menit, tanpa `consent`.
  - `customerId` opsional: member yang dipilih kasir dari pencarian. Bila diisi, reservasi ditautkan ke member itu walau nomornya berbeda; ID yang tidak ada ditolak 422 ("Member tidak ditemukan."). Bila kosong, tautan otomatis lewat nomor yang sama tetap berlaku seperti formulir publik.
- `GET /appointments?date=` memberi daftar satu tanggal (urut jam), `counts` per status, `perStaff` (tanpa yang dibatalkan) dan `pendingNew` (jumlah `NEW` mendatang + tanggal terdekat).
- `GET /appointments/calendar?month=YYYY-MM` memberi `{date,total,newCount}` per hari.
- `POST /sales` menerima `appointmentId` opsional. Baris reservasi dikunci `FOR UPDATE`, harus `NEW`/`CONFIRMED` (selain itu 409), lalu ditandai `DONE` dengan `transaction_id` di transaksi database yang sama. Retry dengan `requestKey` yang sama tetap mengembalikan transaksi yang sama.

**WhatsApp otomatis** (`src/services/whatsapp*.ts`, teks dan aturan murni di `lib/whatsapp-messages.ts`). Pengirimnya WAHA, gateway **tidak resmi** yang login dengan scan QR. Hanya `whatsapp-gateway.ts` yang mengenal WAHA, jadi pindah ke WhatsApp Cloud API cukup mengganti file itu.

- Aktif bila `WHATSAPP_URL` dan `WHATSAPP_API_KEY` terisi. Tanpa itu `GET /whatsapp` mengembalikan `{ enabled: false }` dan tidak ada pesan yang dibuat.
- `WHATSAPP_MODE` bawaannya `test`: hanya nomor di `WHATSAPP_TEST_NUMBERS` yang dikirimi, sisanya dicatat `SKIPPED`. Hanya nilai persis `live` yang mengirim ke semua. Diperiksa saat masuk antrean dan sekali lagi tepat sebelum dikirim.
- Perubahan status dan jadwal memasukkan pesan ke `whatsapp_message` di transaksi yang sama. Mengirim status yang sama tidak membuat pesan baru, dan `notify: false` melewatkannya. Reservasi yang dicatat kasir langsung tidak dikirimi pesan "diterima", tapi tetap mendapat pengingat.
- `whatsapp-worker.ts` dijalankan dari `index.ts` (bukan `createApp`). Satu pesan per giliran dengan jeda acak 10–20 detik, pengingat 30–60 detik.
- **Pengingat H-1**: reservasi `CONFIRMED` besok, mulai `reminder_time` sampai sebelum 20.00. Dilewati bila reservasinya baru dibuat hari itu atau pelanggannya sudah dikirimi pesan hari itu. Indeks unik parsial menjaga satu pengingat per jadwal.
- Tepat sebelum dikirim, pesan dicocokkan lagi dengan reservasinya (`staleReason`). Konfirmasi yang keburu dibatalkan atau dipindah menjadi `SKIPPED`, begitu juga pesan yang menunggu lebih dari 12 jam.
- Gateway belum siap → pesan tetap `PENDING`. Timeout atau koneksi putus saat mengirim → `FAILED` tanpa dicoba lagi otomatis, karena pesannya mungkin sudah sampai.
- Galat WhatsApp 463/475, atau status pembatasan dari gateway → antrean berhenti dan `restriction` terisi.
- Alasan bawaan (Jadwal penuh, Stylist berhalangan) disebut ke pelanggan; catatan dan alasan yang diketik kasir tidak.
- `whatsappText` di respons reservasi adalah teks yang sama untuk tombol WhatsApp manual. Isi pesan dan nomor tidak dicatat di log.

## Voucher, payroll dan keuangan

Voucher terbit menyimpan snapshot aturan dan ID treatment/paket yang berlaku. Perubahan template tidak mengubah voucher yang sudah terbit. Pemakaian menguji pemilik, status, masa berlaku, minimum transaksi dan item yang memenuhi syarat. Diskon hanya diterapkan pada item yang memenuhi syarat dan tidak melebihi nilainya. Daftar `treatmentIds`/`packageIds` dibaca menurut `appliesToAll`: `false` = hanya menu yang tercantum, `true` = semua menu **kecuali** yang tercantum.

### Pelanggan, member dan voucher ulang tahun

Semua orang yang bertransaksi adalah **pelanggan** (tabel `customer`). **Member** hanya penanda di baris yang sama: kolom `member_since` (tanggal mulai, WIB). Migrasi `202612110001_customer_membership` tidak mengisi kolom itu, jadi semua pelanggan lama otomatis jadi pelanggan biasa. Syarat langganan/biaya member masih menunggu keputusan Owner; untuk sekarang admin menandai lewat `POST /customers/{id}/membership` (409 bila sudah member) atau `member: true` saat `POST /customers`. `DELETE …/membership` mengakhiri keanggotaan; voucher yang sudah terbit tetap berlaku. Pelanggan Umum tidak bisa jadi member (422).

Aturan voucher ulang tahun (keputusan Owner 2026-12-11, logika murni di `src/lib/birthday-rules.ts`):

- Khusus member, maksimal **satu per siklus tahunan**. Nilai dari template bernama "Voucher Ulang Tahun" (Owner: 20%, tanpa minimal, 30 hari, smoothing tidak ikut). Menu yang tidak ikut diskon diatur di Pelanggan → Atur voucher; hanya voucher yang terbit sesudahnya yang mengikuti. Template ini tidak bisa diterbitkan lewat `POST /vouchers` (409).
- **Punya tanggal lahir:** voucher bisa diterbitkan dari hari ulang tahun sampai +29 hari (`GET …/birthday-voucher` → `eligible`, `window`). Masa berlaku dihitung dari hari ultah, bukan hari terbit.
- **Tanggal lahir baru diisi** (saat daftar member, saat jadi member, atau diisi belakangan) dan ultah tahun ini sudah lewat: voucher langsung terbit hari itu (`grantedVoucher` di respons). Bila ultah masih di depan, tunggu harinya.
- **Tanpa tanggal lahir:** voucher datang di ulang tahun keanggotaan, mulai tahun kedua (`basis: "anniversary"`).
- **Tanggal lahir hanya bisa diubah setahun sekali** (`birth_date_changed_at`, 365 hari; 409 dengan tanggal boleh ubah lagi). Mengisi dari kosong dan koreksi di hari yang sama selalu boleh.
- Siklus voucher = tahun mulai berlaku (`expiresAt − snapshotValidityDays`). Penerbitan mengunci baris pelanggan (`FOR UPDATE`), jadi dua kasir bersamaan hanya menghasilkan satu voucher.
- Wawasan INS-11 (ulang tahun mendatang) hanya menghitung member yang masih berlaku.

**Masa berlaku member** (keputusan 2026-12-11, logika murni di `src/lib/membership-rules.ts`):

- Kolom `member_until` (migrasi `202612110002_membership_expiry`) = hari terakhir masih member, inklusif. CHECK: terisi bersama `member_since` dan tidak lebih awal. Member yang sudah ada diberi 12 bulan sejak tanggal mulai.
- Lama masa member diatur di `GET/PATCH /membership/settings` (`periodMonths` 1–36, tabel satu baris `membership_setting`, nilai awal 12 menunggu keputusan Owner). Perubahan hanya berlaku untuk pendaftaran/perpanjangan berikutnya.
- Status dihitung dari tanggal hari ini (WIB), tanpa job terjadwal: `active`; `expiring` = 14 hari terakhir; `expired` = sehari setelah `member_until`. Benefit member (voucher ulang tahun, nanti diskon) hanya saat `active`/`expiring`. Status voucher mengembalikan `membership` dan alasan `member-expired`. Voucher yang sudah terbit tetap berlaku.
- **Perpanjang** (`POST …/membership/renew {currentUntil}`) hanya untuk member yang masih berlaku: disambung dari hari setelah `member_until`, `member_since` tetap. `currentUntil` harus sama dengan data (409 bila berubah), jadi klik ganda atau dua kasir tidak memperpanjang dua kali.
- Setelah berakhir, `POST …/membership` memulai lagi dari hari ini (`member_since` di-reset). Selama masih berlaku, `POST` ditolak 409.
- Daftar `membership=expiring` diurutkan dari yang paling dekat habis; `expired` dari yang baru habis. `member=true` = masih berlaku; `member=false` = pelanggan biasa atau member yang sudah berakhir.
- Daftar/perpanjang/akhiri dicatat di `pos_audit` (`MEMBER_JOIN`, `MEMBER_RENEW`, `MEMBER_END`). Biaya member belum dicatat (menunggu Owner).

Pengaturan payroll menyimpan tarif/acuan per staf (satu pengaturan per staf; POST kedua ditolak 409, ubah lewat PATCH). Rekap gaji bulanan dihitung server mengikuti SCRUM-19: **gaji = komisi bulanan + gaji pokok + uang harian × hari kerja + bonus Jumat + bonus target + reward kuartal + bonus lain − potongan/kasbon**. Klien `POST /payroll` hanya mengirim `staffId`, `month` dan `workDays` (dari absen Owner). Server mengambil pengaturan terbaru, menyimpan `dailySalary` sebagai tarif × `workDays` (akumulasi), memberi `targetBonusAmount` hanya bila omzet dikerjakan bulan itu ≥ `targetRevenue` (> 0), memberi reward kuartal pada bulan ke-3/6/9… sejak `quarterlyRewardStartMonth`, dan bonus Jumat flat bila aktif. Komisi bulan itu (aturan rekap komisi) disimpan sebagai baris bonus `Komisi bagi hasil` (judul ini dicadangkan sistem), sehingga gaji yang sudah direkap tidak berubah walau tarif menu diubah. Satu staf hanya punya satu rekap per bulan (409); bulan yang belum dimulai dan staf tanpa pengaturan ditolak (422).

`GET /payroll/preview?month=YYYY-MM` memberi pratinjau per staf aktif (dan staf yang bekerja/direkap bulan itu): pengaturan, item, omzet dikerjakan, komisi, item perlu review, `hariBertransaksi` (hari dengan minimal satu item, saran hari kerja), draf hitungan dan rekap yang sudah ada beserta `total`. Pembayaran memakai rumus total yang sama, mengembalikan payroll yang sama bila diulang dan tidak membuat pengeluaran kedua; payroll dibayar tidak menerima bonus/potongan baru.

Recurring expense menyimpan jadwal dan tidak membayar otomatis. Rekonsiliasi menerima `expectedCash` dari perhitungan saldo pembukaan/pergerakan kas admin, lalu menghitung `difference` dan `MATCH`/`SURPLUS`/`DEFICIT`. Tidak ada asumsi bahwa jumlah penjualan harian adalah saldo laci kas. Tutup kasir harian dari kasir memakai `/cash-closings` (bagian berikut), dan server yang menghitung kas seharusnya.

`GET /finance` memuat 100 pengeluaran, anggaran dan rekonsiliasi terbaru; `GET /payroll` memuat 100 rekap terbaru. Daftar master dimuat seluruhnya untuk skala salon ini.

## Tutup kasir harian

**`GET /cash-closings?date=YYYY-MM-DD`** (default hari ini WIB; tanggal mendatang 422) memberi:

- `sales`: jumlah dan total `actual_price` (setelah voucher) per metode `CASH`/`QRIS`/`TRANSFER`, plus `transactionCount` dan `total`.
- `closing` bila tanggal itu sudah ditutup, dan `canCorrect`.
- `lateSales {count, cash}`: transaksi yang masuk setelah kasir ditutup, dihitung dari selisih terhadap snapshot (bukan perbandingan jam).
- `lastOpening {amount, date}`: modal awal dari tutup kasir terakhir sebelum tanggal itu, untuk mode Otomatis.
- `firstDate` (batas 30 hari ke belakang) dan `history` 7 hari (jumlah transaksi, total, penjualan tunai, tutup kasir bila ada).

**`POST /cash-closings`.** Klien hanya mengirim isian kasir; server menghitung sisanya.

- **Kas seharusnya = modal awal + penjualan tunai − kas keluar.** `difference = actualCash − expectedCash`, status `MATCH`/`SURPLUS`/`DEFICIT`.
- `openingCashMode`: `AUTO` memakai modal awal dari tutup kasir terakhir (422 bila belum ada); `MANUAL` wajib `openingCash`.
- `cashOut` > 0 wajib `cashOutNote`. Selisih ≠ 0 wajib `notes`. Kas seharusnya negatif ditolak 422.
- `denominations {counts, coins}` opsional (pecahan 100.000–1.000 dan koin); jumlahnya harus sama dengan `actualCash`.
- `qrisChecked`/`transferChecked` mencatat apakah kasir sudah mencocokkan notifikasi QRIS/mutasi bank.
- Satu tutup kasir per tanggal (advisory lock per tanggal; yang kedua 409). Tanggal lebih dari 30 hari lalu ditolak 422.
- `cashier_name` diambil dari profil admin. Audit `CASH_CLOSING_CREATED` di `pos_audit`.

**`PATCH /cash-closings/{id}` (Koreksi)** menerima isian yang sama tanpa `date`. Hanya bisa di hari yang sama dengan saat kasir ditutup (WIB); setelah itu 409. Penjualan dihitung ulang, jadi transaksi setelah tutup ikut masuk. Audit `CASH_CLOSING_UPDATED`.

**Penyimpanan.** Migrasi `202612050001_cash_closing` menambah kolom di tabel lama `cash_reconciliation`, supaya `GET /finance` tetap melihat semua rekonsiliasi:

- `opening_cash`, `opening_cash_source` (`AUTO`/`MANUAL`), `cash_out`, `cash_out_note`
- snapshot `cash_sales`/`qris_sales`/`transfer_sales` dan `cash_count`/`qris_count`/`transfer_count`
- `qris_checked`, `transfer_checked`, `denominations` (jsonb), `updated_at`

Baris lama dan `POST /finance/reconciliations` tidak berubah (kolom baru `NULL`). CHECK `cash_reconciliation_closing_check` hanya berlaku bila `opening_cash` terisi. Batas satu per tanggal dijaga advisory lock dan diperiksa `tests/database-integrity.sql`; repo mencerminkan semua index di `schema.prisma`, jadi tidak memakai partial unique index.

## Laporan dan batas historis

`GET /reports?from=2026-04-01&to=2026-05-16` mengagregasi tabel `customer_transaction` menurut tanggal. Default laporan/CSV adalah 30 hari terakhir. Tren treatment mengecualikan kategori teknis 14–19; omzet harian tetap menghitung seluruh transaksi agar sama dengan buku kas. Total item adalah harga sebelum diskon voucher, sementara omzet memakai `actual_price` setelah diskon.

Data buku lama tidak mendukung analisis jam sibuk, retensi/churn/RFM pelanggan, atau market basket. API mengembalikan catatan batas tersebut bersama laporan. Baca [catatan kamus data](../docs/database-dictionary.md).

`GET /reports/insights` menjalankan aturan `src/insights/aturan_insight.json` (SCRUM-21 v1.3-draft, sama dengan repo `business-insight-salon`). INS-05 tidak membandingkan nama di `ambang.kecualikan_stylist` (pemilik salon, dikonfirmasi 2026-12-03) karena perannya berbeda; pencocokan nama tanpa membedakan huruf besar. Ambang, template dan status aktif diubah di file itu, bukan di kode. Urutannya peringatan > peluang > info, dan di tingkat yang sama mengikuti urutan aturan di file, maksimal 2 per topik dan 5 total.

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
| `WHATSAPP_URL`, `WHATSAPP_API_KEY` | Gateway WAHA; kosong = tanpa pesan otomatis                |
| `WHATSAPP_MODE`                    | `test` (bawaan) atau `live`                                |
| `WHATSAPP_TEST_NUMBERS`            | Nomor yang boleh dikirimi di mode `test`, dipisah koma     |

Login admin dibatasi 10 percobaan total per 15 menit. Password baru minimal 12 karakter, maksimal 72 byte UTF-8. CORS tidak memakai wildcard. Header Origin wajib pada mutasi.

Setelah mengubah kontrak, jalankan `npm run docs:export`. Tes memeriksa kesesuaian route, OpenAPI dan artifact. Tes integrasi menguji username unik, Kelola akun (hanya Owner, akun nonaktif tidak bisa masuk), bcrypt/session, transaksi dan retry serentak, voucher snapshot, payroll, reservasi (formulir publik, batas, konfirmasi, transaksi), laporan, ID besar dan kalender WIB pada database khusus `_test`.
