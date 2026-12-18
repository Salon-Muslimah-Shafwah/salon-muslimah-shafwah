# Frontend React + Vite

Aplikasi kasir Shafwah POS: **React 19 + Vite + TypeScript**, styling **Tailwind CSS v4 + shadcn/ui** (Radix), routing **React Router**, HTTP **Axios** (`src/lib/api.ts`), grafik **Recharts**. Font di-self-host lewat `@fontsource-variable`: Figtree untuk seluruh UI, Fraunces hanya untuk logo "Shafwah".

Acuan desain: paket SCRUM-6 (`DESIGN.md` v3, `RESPONSIVE.md`, hasil Google Stitch). Token warna, tone pendukung (biru/amber/ungu), bayangan kartu, dan warna grafik dipetakan di `src/index.css`.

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
│   ├── ui/            # komponen shadcn/ui (button, badge, dialog, sheet, command, …) + segmented.ts
│   ├── layout/        # AppShell + topbar, Sidebar (rail md / sidebar lg+), BottomNav (HP), nav.ts,
│   │                  # CommandPalette (Ctrl/⌘ K: halaman + pelanggan), UserMenu (akun, kata sandi, Keluar)
│   ├── stat-card.tsx    # StatCard + IconBadge (kartu angka dengan ikon ber-tone)
│   └── user-avatar.tsx  # avatar inisial, warna tetap per nama
├── features/
│   ├── auth/          # SessionProvider (GET /me), LoginPage (/masuk), RequireAuth, AccountDialog
│   ├── kasir/         # KasirPage (/kasir): katalog, keranjang, voucher, pembayaran, komisi, struk 58mm
│   ├── reservasi/     # /reservasi (daftar janji temu kasir) dan /janji-temu (formulir publik)
│   ├── chat/          # panel Tanya Shafwah: pelanggan (/janji-temu) dan kasir (bar atas), harga pendamping
│   ├── tutup-kasir/   # /tutup-kasir: ringkasan harian, hitung uang fisik, selisih, koreksi, laporan 58mm
│   ├── member/        # /member = Pelanggan (daftar, form), /member/:id (detail, keanggotaan), voucher ulang tahun
│   ├── dashboard/     # /dashboard: KPI, wawasan 30 hari, tren omzet, metode bayar, stylist, PDF A4
│   ├── komisi/        # /komisi: rekap komisi stylist, rincian kategori, detail item, slip A5, CSV
│   ├── gaji/          # /gaji: penggajian stylist, pengaturan gaji, rekap bulanan, kasbon, bayar, slip A5
│   ├── menu/          # /menu: kelola menu satuan, kategori, paket, harga dan tarif komisi
│   └── stylist/       # /stylist: tambah, ubah dan nonaktifkan stylist
├── hooks/             # useRequest, useMediaQuery, useStoredBoolean
├── lib/               # api (Axios), format (Rupiah/tanggal), errors, avatar (inisial + tone)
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

## Pembayaran dan struk

- **Pelanggan Umum.** Kasir memakai baris pelanggan "Pelanggan Umum" (dikenali dari namanya, `kasir/api.ts`) sebagai default saat dibuka dan setelah tiap transaksi.
  - Di pemilih pelanggan, "Pelanggan Umum" selalu ada paling atas; tombol di sampingnya mengembalikan pilihan ke Pelanggan Umum. Badge status member (Member / n hari lagi / berakhir) hanya untuk pelanggan yang pernah ditandai member.
  - Bila data belum punya baris Pelanggan Umum, baris itu dibuat sekali (`phoneNumber`/`address` "-") saat dipilih.
- **Alur.** Bayar → dialog Pembayaran (`payment-form.tsx`) → `POST /sales` → layar sukses (`payment-success.tsx`).
  - Tunai: uang diterima + tombol uang cepat + kembalian.
  - QRIS/Transfer: kasir wajib mencentang "Saya sudah cek mutasi masuk" (`verified: true`).
  - Payload disusun `buildSalePayload` (`payment.ts`). Header `employeeId` = stylist item pertama, `notes` = sumber kunjungan.
- **Idempotensi.** `requestKey` dibuat sekali per transaksi dan dipakai ulang saat retry. Server mengembalikan transaksi yang sama, sehingga klik ganda atau koneksi putus tidak mencatat dua kali. Kunci baru dibuat saat "Transaksi Baru".
- **Komisi** di layar sukses dihitung frontend (`commission.ts`) dari tarif yang dibekukan server di setiap item (`commissionPercent`), jadi angkanya sama dengan Rekap Komisi. Item tanpa tarif tersimpan ikut tarif menu saat ini, sama seperti laporan. Aturannya mengikuti SCRUM-19:
  - R-01: tarif per menu.
  - R-02: bagi harga paket pro-rata berdasarkan harga minimum komponen, lalu bulatkan komisi per treatment.
  - R-04: dihitung dari harga sebelum diskon.
  - R-05: menu tidak dikenal = Rp 0 + "Perlu review".
- **Struk 58mm** disusun `buildReceiptLines` (`receipt.ts`): 32 karakter per baris, nomor `TRX-YYYYMMDD-<id>`.
  - Struk tidak dicetak otomatis setelah "Simpan Pembayaran". Struk tampil di layar sukses, dan kasir menekan "Cetak Struk" bila perlu.
  - Cetak memakai dialog print browser (`window.print`). Hanya `.print-receipt` yang tercetak, dengan area 48mm dan tinggi kertas mengikuti panjang struk.
  - Pilih printer thermal 58mm yang terpasang di OS. Di Android bisa lewat print service seperti RawBT.
  - Uang diterima dan kembalian tidak disimpan backend, jadi hanya muncul di struk pada layar sukses transaksi itu.

## Dashboard keuangan (`/dashboard`, SCRUM-25)

Angka mengikuti spesifikasi agregasi finansial SCRUM-25. Semuanya dihitung di frontend dari `GET /reports`, tanpa endpoint baru.

- **Omzet** = omzet bersih (`summary.omzet`, uang yang dibayar setelah diskon voucher).
- **Pendapatan setelah komisi** = omzet bersih − komisi stylist (`netAfterCommission`). Trennya dibanding `previousSummary`.
- **Rasio komisi** = komisi ÷ omzet kotor (`commissionRatio`). Omzet kotor = jumlah `staff[].omzet`, yaitu harga item sebelum diskon.
- **Tren Omzet**: Harian / Mingguan / Bulanan, disimpan di `?tren=harian|mingguan|bulanan` dan ikut terbawa saat periode diganti.
  - Minggu memakai ISO (Senin–Minggu).
  - Harian hanya sampai 92 hari. Mingguan butuh minimal 2 minggu; bulanan butuh minimal 2 bulan.
  - Pilihan yang tidak tersedia kembali ke bawaan: harian, atau bulanan bila rentangnya lebih dari 92 hari.
  - Garis "periode lalu" hanya di mode harian.
- **Rekap per Periode** (`period-recap.tsx`):
  - Mengikuti grafik; grafik harian direkap per minggu.
  - Baris minggu/bulan yang terpotong rentang ditandai "tidak penuh" dan tidak diberi pertumbuhan.
  - Total dijumlah dari ember yang sama dengan grafik, jadi selalu sama dengan KPI.
  - Komisi per periode belum ada di laporan.
- **Metode Pembayaran**: porsi menurut omzet, bukan jumlah transaksi. Tunai/QRIS/Transfer selalu tampil walau 0.
- **Unduh PDF**: tabel rekap boleh berlanjut ke halaman berikutnya. Header tabel diulang di tiap halaman, baris Total hanya sekali.

## Pelanggan, member dan voucher ulang tahun

Menu **Pelanggan** (route tetap `/member`) berisi semua pelanggan. Member hanya penanda (`memberSince` + `memberUntil`); semua pelanggan lama jadi pelanggan biasa sampai ditandai. Member berakhir otomatis sehari setelah `memberUntil`; status dihitung di `membership.ts` (`membershipStatus`, sama dengan server) dan tampil sebagai badge **Member** (hijau), **Member · n hari lagi** (kuning, 14 hari terakhir) atau **Member berakhir** (abu-abu) lewat `membership-badge.tsx`. Aturan lengkap voucher ulang tahun ada di README backend ("Pelanggan, member dan voucher ulang tahun"); layar hanya menampilkan status dari server.

- **Daftar `/member`.**
  - Kartu "Total pelanggan" dengan jumlah member aktif dan tautan "n segera berakhir" (atau "Lihat member"); badge status member di baris pelanggan.
  - Pilihan **Status member**: Member aktif, Segera berakhir, Member berakhir (`GET /customers?membership=`). Di dua status terakhir ada kolom tanggal berakhir dan tombol WhatsApp **Ingatkan** (`renewalReminderText`, tanpa janji promo).
  - Tombol **Aturan member** membuka `membership-settings-dialog.tsx` untuk lama masa member (1–36 bulan). Biaya dan diskon member menyusul.
  - Cari nama atau no. HP, dengan filter "Member" (`GET /customers?member=true`) dan "Ulang tahun 7 hari". Query berupa nomor dicari tanpa strip dan tanpa awalan `0`/`62` (`phoneSearchTerm`), jadi `0812-3456` juga menemukan nomor tersimpan `62812…`. Aturan yang sama dipakai pencarian pelanggan di Kasir dan Catat Reservasi.
  - Tabel di tablet/laptop, kartu + tombol "+" di HP.
  - Pelanggan Umum tidak ditampilkan.
- **Form pelanggan (`member-form.tsx`).**
  - Saat tambah: checkbox **Daftarkan sebagai member** (mengirim `member: true`).
  - Tanggal lahir opsional tapi disarankan: bila kosong muncul peringatan bahwa voucher baru datang setahun setelah jadi member. Setelah tersimpan, tanggal lahir terkunci setahun (`birthDateLockedUntil` di `membership.ts`, sama dengan server); kolomnya nonaktif dengan tanggal boleh ubah lagi.
  - Bila server langsung menerbitkan voucher (`grantedVoucher`), muncul toast "Voucher ulang tahun langsung aktif".
  - Wadah: drawer di tablet/laptop, layar penuh di HP.
  - Alamat wajib, tanggal lahir opsional. Checkbox persetujuan hanya jadi syarat di form, tidak disimpan backend.
  - No. HP dicek ke `GET /customers?q=` sebelum simpan, karena backend belum punya constraint unik.
  - No. HP memakai `PhoneInput` (lihat "Format No. HP" di bawah); detail member menampilkan nomor dengan format yang sama.
  - Dipakai juga dari pemilih pelanggan di Kasir ("Tambah pelanggan baru").
- **Segmen RFM (SCRUM-24)** dari `GET /customers/segments`. Datanya sama dengan wawasan INS-10/13/14.
  - Daftar `/member`:
    - Kolom Segmen; "—" bila member tidak datang dalam 180 hari.
    - Kartu **Perlu disapa** (At Risk + Potensial).
    - Filter **Perlu disapa**: At Risk dulu, lalu Potensial, belanja terbesar dulu.
    - Pilihan **Segmen** untuk melihat satu segmen.
  - Daftar segmen (`segment-list.tsx`) menampilkan hari datang dan belanja 180 hari terakhir, saran per segmen, dan tombol **WhatsApp**.
    - Tombol membuka `wa.me` dengan pesan sapaan ramah tanpa janji promo (`segment.ts`).
    - Nomor yang tidak valid membuat tombolnya nonaktif.
  - Detail member: badge segmen. Untuk At Risk/Potensial juga ada catatan saran dan tombol "Sapa via WhatsApp".
  - Segmen dimuat terpisah. Kalau gagal, halaman tetap tampil tanpa segmen.
  - "Kunjungan" di daftar tetap berarti jumlah transaksi sepanjang waktu. Angka RFM selalu diberi label "180 hr".
- **Detail `/member/:id`.**
  - Riwayat per kunjungan dari `GET /customers/:id/treatments`, dikelompokkan per transaksi (`history.ts`).
  - Total belanja, rata-rata, menu favorit, stylist langganan, dan voucher.
  - **Kebiasaan Kunjungan** (`habits-card.tsx`, `memberHabits` di `history.ts`). Kunjungan = tanggal WIB unik, sama seperti analisis RFM SCRUM-24.
    - Isi: jarak kunjungan (median dan rata-rata), hari favorit (maks. 2 bila seri), porsi Sabtu–Minggu, kategori favorit (paket dihitung "Paket").
    - Pola hari dan jarak baru tampil mulai 2 hari kunjungan.
    - Nama kategori dari `GET /categories`. Kalau gagal dimuat, baris kategori saja yang hilang.
  - **Keanggotaan** (`membership-card.tsx`): status member/pelanggan biasa, masa berlaku (`membershipNote`), ringkasan voucher ulang tahun (`birthdayVoucherSummary`), tombol **Jadikan Member** / **Perpanjang** dan "Akhiri keanggotaan" (untuk koreksi) dengan dialog konfirmasi.
  - `membership-dialog.tsx` menampilkan pratinjau masa baru (`nextPeriod`): masih berlaku → disambung dari tanggal berakhir (`POST …/membership/renew` dengan `currentUntil`); belum/sudah berakhir → mulai hari ini. Dialog yang sama dipakai di Kasir.
  - "Buat Transaksi" membuka Kasir dengan pelanggan terpilih.
- **Voucher ulang tahun.**
  - **Template.** Template bernama "Voucher Ulang Tahun" diatur dari tombol "Atur voucher": persen/nominal, minimal transaksi, masa berlaku sejak hari ultah. Default form mengikuti keputusan Owner: 20%, tanpa minimal, 30 hari.
  - **Kapan ditawarkan.** Saat kasir memilih member, Kasir memuat `GET /customers/:id/birthday-voucher`. Bila member yang masih berlaku sedang di masa voucher, atau voucher ulang tahun yang sudah terbit masih aktif (`offersBirthdayVoucher`), banner pink muncul dan modal terbuka sekali. Kasir menerbitkan lewat `POST /customers/:id/birthday-voucher`, lalu memakai voucher. Pelanggan biasa dan member yang sudah berakhir tidak ditawari voucher baru.
  - **Masa member di Kasir.** Member yang segera berakhir (kuning) atau sudah berakhir (abu-abu) memunculkan banner dengan tombol **Perpanjang** (`MembershipDialog`).
  - **Estimasi di keranjang.** Diskon di keranjang dihitung `estimateVoucherDiscount` (`voucher.ts`) dengan rumus yang sama seperti backend. Kalau minimal transaksi belum terpenuhi, `voucherId` tidak dikirim, supaya transaksi tidak ditolak.
  - **Diskon final** dihitung server. Komisi tetap dari harga normal (R-04).
  - **Kode voucher** dari server berupa UUID, jadi layar menampilkan 8 karakter pertama dan struk memakai nama voucher.

## Wawasan di Dashboard (SCRUM-21)

- Panel "Wawasan 30 hari" menampilkan `GET /reports/insights`: judul, level (ikon + label), dan pesan.
- Baris **Langkah** berisi `action` (kolom `tindakan` di `aturan_insight.json`), disaring oleh `insightSteps` (`insight-action.ts`):
  - kalimat yang separuh katanya atau lebih sudah ada di pesan dibuang, supaya saran tidak terbaca dua kali;
  - kalimat bersyarat ("Jika naik…/Jika turun…") dibuang, karena pesan sudah memuat saran sesuai arah;
  - kode aturan (INS-xx) tidak ditampilkan.
- Bila semua kalimat terbuang, baris Langkah tidak muncul.

## Rekap Komisi (`/komisi`, SCRUM-8)

- **Sumber data.** `GET /reports/commissions` memakai SQL komisi yang sama dengan leaderboard dashboard, jadi angkanya selalu sama. Aturannya dari SCRUM-19:
  - tarif per menu, dibekukan per item saat transaksi (mengubah tarif di halaman Menu & Harga tidak menggeser rekap lama)
  - komisi paket pro-rata dan dibulatkan per treatment
  - komisi dihitung dari harga sebelum diskon voucher
  - menu tanpa tarif ditahan Rp 0 dan ditandai "Perlu review"
- **Isi halaman.**
  - Ringkasan per stylist dengan total.
  - Rincian per kategori dan detail item untuk stylist terpilih. Stylist yang dipilih disimpan di URL `?stylist=<id>`; periodenya sama dengan Dashboard.
  - Filter **Perlu review** (`?review=1`) di detail item hanya menampilkan item dari menu tanpa tarif. Tombol "Tampilkan item" di kartu Perlu review langsung membuka stylist dengan item ditahan terbanyak. Begitu tarif menunya diisi di Menu & Harga, item tersebut ikut tarif baru.
- **Slip komisi.** Dicetak A5 tegak lewat portal `.print-slip`, jadi hanya slip yang ikut tercetak.
- **Unduh CSV.** Mengambil `GET /reports/commissions/export` (satu baris per item).
- **Status gaji.** Bila periode tepat satu bulan, kolom Status menampilkan "Masuk rekap gaji" atau "Gaji dibayar …" dari halaman Penggajian. Penyesuaian manual komisi per item belum ada (menunggu skema SCRUM-20).

## Penggajian (`/gaji`, SCRUM-8)

Halaman Owner untuk gaji bulanan stylist dengan rumus SCRUM-19: **komisi + gaji pokok + uang harian × hari kerja + bonus Jumat + bonus target (bila omzet ≥ target) + reward kuartal + bonus lain − kasbon**. Semua angka dihitung server (`GET /payroll/preview`, `POST /payroll`); `features/gaji/salary.ts` hanya menyusun rincian untuk tampilan dan menghitung ulang uang harian saat hari kerja diubah.

- `?bulan=YYYY-MM` (default bulan lalu, tidak bisa melewati bulan ini) dan `?tab=pengaturan`.
- **Pengaturan gaji**: satu pengaturan per stylist (POST pertama, PATCH berikutnya). Tarif baru tidak mengubah rekap yang sudah dibuat.
- **Rekap bulanan**: hari kerja terisi dari hari bertransaksi dan bisa diubah sesuai absen fingerprint. Saat "Buat rekap gaji", server menyimpan komisi bulan itu sebagai baris `Komisi bagi hasil` (dikunci). Setelah direkap, bonus dan kasbon bisa ditambah, lalu "Bayar gaji" (Tunai/Transfer) mencatat satu pengeluaran dan mengunci rekap.
- Status: Belum diatur → Draf → Direkap → Dibayar. Slip gaji A5 memakai `components/print-sheet.tsx` (sama dengan slip komisi).
- Halaman Komisi menampilkan badge "Masuk rekap gaji" / "Gaji dibayar …" bila periodenya tepat satu bulan.
- Nominal pengaturan di demo adalah contoh; nilai sebenarnya dikonfirmasi Owner.

## Menu & Harga (`/menu`, SCRUM-50)

Halaman Owner untuk katalog yang dipakai Kasir (mockup 10). Data dari `GET /catalog` (termasuk yang nonaktif); simpan lewat `POST`/`PATCH` `/categories`, `/services`, `/packages`. Aturan form ada di `features/menu/catalog.ts` (diuji di `catalog.test.ts`).

- **Menu satuan.** Daftar kategori di kiri (xl) atau chip yang bisa digulir; kategori terpilih disimpan di URL `?kategori=<id>`. Tabel di tablet/laptop, daftar ketuk-untuk-edit di HP. Cari nama dan centang "Tampilkan nonaktif".
- **Form menu** (drawer kanan, layar penuh di HP):
  - Jenis harga Tetap (1 harga), Pilihan (minimal 2 harga berbeda, diurutkan) atau Rentang (minimum < maksimum).
  - Komisi wajib diisi (boleh 0%, chip cepat 0/5/10/15%). Bila tarif diubah, form menjelaskan bahwa tarif baru hanya berlaku untuk transaksi berikutnya.
  - "Aktif di kasir": menu nonaktif hilang dari Kasir, riwayatnya tetap.
- **Nonaktifkan** dari tabel meminta konfirmasi; mengaktifkan lagi langsung. API tidak punya DELETE, dan `PATCH` memakai skema lengkap, jadi status dikirim bersama seluruh data baris.
- **Kategori.** Tambah dan ubah nama (belum bisa dihapus). Kategori baru langsung terpilih.
- **Paket.** Kartu dengan harga, estimasi komisi pro-rata dari API katalog, dan isi paket. Form paket memilih isi dari menu aktif (menu nonaktif yang sudah ada di paket tetap tampil).
- Ringkasan "Komisi belum diisi" menghitung menu aktif tanpa tarif, yang di Rekap Komisi tampil sebagai "Perlu review".

## Stylist (`/stylist`)

Daftar stylist dari `GET /staff` (termasuk yang nonaktif); simpan lewat `POST`/`PATCH /staff`. Aturan form ada di `features/stylist/stylist.ts` (diuji di `stylist.test.ts`).

- **Tambah dan ubah:** nama (wajib, tidak boleh kembar) dan No. HP (opsional, tampil tersamar). `PATCH` memakai skema lengkap, jadi status dan peran lama dikirim ulang apa adanya.
- **Nonaktifkan** meminta konfirmasi dan memperingatkan bila itu stylist aktif terakhir. Stylist nonaktif hilang dari Kasir dan formulir reservasi; riwayat transaksi, komisi dan gajinya tetap. Tidak ada hapus.
- Bila belum ada stylist aktif, Kasir menampilkan pita "Belum ada stylist aktif" dengan tautan ke halaman ini.

## Akun & kata sandi (menu avatar)

`features/auth/account-dialog.tsx` mengirim `PATCH /me` berisi kolom yang berubah saja (aturan di `account.ts`).

- Ganti nama langsung tersimpan. Ganti nama pengguna atau kata sandi perlu kata sandi sekarang; bila salah, server menjawab 422 dan pengguna tetap masuk.
- Setelah kata sandi diganti, server mencabut semua sesi. Aplikasi kembali ke `/masuk` dengan penjelasan (`endSession`).

## Reservasi (`/reservasi`, `/janji-temu`, SCRUM-51)

Aturan bersama (label status/sumber, nomor WhatsApp, tanggal, isi keranjang) ada di `features/reservasi/appointment.ts`, dan logika jadwal (tanggal/jam yang bisa dipesan, peringatan kasir) di `schedule.ts`. Keduanya punya berkas `.test.ts`.

- **Formulir publik `/janji-temu`.** Di luar login dan AppShell, dimuat sebagai chunk terpisah. Mobile-first, lebar maksimal 640px di desktop.
  - **Jadwal** ada paling atas, jadi bisa dilihat tanpa mengisi apa pun. `ScheduleCalendar` menandai tiap tanggal Kosong / Hampir (penuh) / Penuh / Tutup sampai 30 hari ke depan; `SlotGrid` menandai jamnya Kosong / Sisa 1 / Penuh / Tutup / Lewat. Yang tidak bisa dipesan dinonaktifkan. Keduanya ada di `schedule-picker.tsx` dan dipakai juga oleh Ubah Jadwal.
  - Stylist yang sudah punya janji di jam terpilih ditandai "Ada janji"; sebaliknya, jam saat stylist pilihan sibuk tidak bisa dipilih.
  - Bila jam keburu diambil orang lain (409), jadwal dimuat ulang dan isian lain tetap ada.
  - Isian: nama, No. WhatsApp (prefiks +62, terformat `812-3456-7890` saat diketik, divalidasi saat keluar dari kolom), layanan (`ServicePicker`: cari, chip kategori, Paket, maksimal 10, ringkasan estimasi harga), stylist "Bebas" atau nama, catatan, dan persetujuan penggunaan data.
  - Setelah terkirim: kode `RSV-…` dengan badge "Menunggu konfirmasi" dan tombol "Buat reservasi lain".
  - **Chatbot** menaut ke `/janji-temu?sumber=chatbot`, sehingga sumbernya tercatat "Chatbot".
  - **Tanya Shafwah** (`features/chat/public-chat.tsx`). Muncul hanya bila `GET /public/chat` mengembalikan `enabled: true`: kartu "Ada pertanyaan dulu?" di atas formulir dan tombol "Tanya" di header.
    - Panel kanan 420px di tablet/laptop, layar penuh di HP. Pesan dikirim ke `POST /public/chat` dengan UUID sesi yang sama selama panel terpasang; teks tebal, butir, dan tautan http(s) di jawaban ditampilkan rapi tanpa merender HTML (`answerParts` di `features/chat/chat.ts`).
    - Bila chatbot menawarkan reservasi atau pengguna memintanya, tombol **Isi formulir reservasi** menutup panel, mengubah sumber jadi Chatbot, lalu memfokuskan kolom nama.
    - Galat (chatbot mati, 429) tampil sebagai gelembung merah; formulir tetap bisa dipakai.
- **Daftar kasir `/reservasi`** (mockup 07). Tanggal disimpan di `?tanggal=`, tampilan di `?tampilan=bulan`.
  - Tampilan **Hari | Bulan**. Bulan (`month-board.tsx`): jumlah booking tiap tanggal, jam dan nama di layar lebar, tanda Tutup; ketuk tanggal untuk membuka harinya.
  - **Isi per jam** (`hour-strip.tsx`): terisi berapa dari kuota. Ketuk jam untuk mencatat reservasi, menutup, atau membukanya lagi.
  - **Ubah Jadwal** (`reschedule-sheet.tsx`): pindah tanggal, jam, atau stylist tanpa membatalkan, lalu mengabari pelanggan jadwal lama dan barunya.
  - **Atur Jadwal** (`schedule-settings.tsx`): kuota per jam serta tanggal/jam yang ditutup beserta alasannya. Bila yang ditutup sudah punya reservasi, jumlahnya ditampilkan supaya pelanggannya dikabari.
  - Kasir tetap boleh memakai jam yang penuh, tutup, atau di luar jam booking; Catat Reservasi dan Ubah Jadwal hanya memberi peringatan.
  - Navigasi tanggal (‹ ›, pemilih tanggal, "Hari ini") dan banner jumlah reservasi Baru yang menunggu.
  - Tab status Semua/Baru/Dikonfirmasi/Selesai/Dibatalkan dengan jumlah.
  - Kartu: jam, kode, status, nama, badge Member/"Pelanggan baru", sumber, layanan (menu nonaktif dicoret), stylist, nomor disamarkan, catatan.
    - Baru: Konfirmasi / Hubungi via WhatsApp / Ubah Jadwal / Tolak.
    - Dikonfirmasi: Mulai Transaksi / Hubungi via WhatsApp / Ubah Jadwal / Batalkan.
    - Selesai: nominal dan nomor TRX.
  - Tolak/Batalkan membuka dialog alasan (Jadwal penuh, Stylist berhalangan, Pelanggan membatalkan, Lainnya + catatan).
  - Setelah konfirmasi, pembatalan, atau pindah jadwal, pelanggan dikabari otomatis bila WhatsApp otomatis aktif, dan kartu menampilkan status pesannya. Bila tidak aktif, belum terhubung, atau pesannya dilewati, toast menawarkan pesan `wa.me/62…` yang sudah terisi (teksnya `whatsappText` dari server).
  - Dialog Tolak/Batalkan dan Ubah Jadwal punya centang "Kabari pelanggan lewat WhatsApp"; awalnya mati untuk alasan "Pelanggan membatalkan".
  - Panel kanan (xl): kalender bulan (titik merah muda = ada yang Baru, hijau = terjadwal) dan jumlah per stylist. Di bawah xl, kalender diganti strip minggu.
  - "Catat Reservasi" (sheet) untuk janji dari WhatsApp, Google Maps atau telepon; langsung Dikonfirmasi.
  - Pelanggan dipilih lewat `CustomerSearch` (`customer-search.tsx`), bergaya seperti daftar layanan: ketik no. HP atau nama, lalu ketuk member dari daftar (Pelanggan Umum disaring). Member terpilih tampil sebagai kartu dengan tombol "Ganti", dan `customerId`-nya dikirim ke server.
  - Baris "Pelanggan baru" membuka kolom Nama + No. WhatsApp, terisi dari teks pencarian. Bila nomor lengkap ternyata milik member, form memberi tahu bahwa reservasi akan ditautkan otomatis (server tetap memakai pencocokan nomor) dan menawarkan "Pilih <nama>".
  - Belum memilih member dan belum membuka "Pelanggan baru" → "Pilih member atau isi pelanggan baru."
- **Mulai Transaksi** membuka `/kasir?reservasi=<id>`.
  - Kasir mengisi keranjang dari layanan reservasi dengan stylist pilihan, memasang sumber kunjungan (Formulir/Chatbot → Formulir Web, WhatsApp/Telepon → Reservasi WhatsApp, Google Maps → Reservasi Google Maps), dan memilih member yang tertaut (bila tidak ada, Pelanggan Umum).
  - Harga Pilihan/Rentang tetap dipilih kasir. Menu yang sudah nonaktif dilewati dengan pemberitahuan.
  - Banner "Dari reservasi RSV-…" tampil selama transaksi; "Lepas" melepas tautannya.
  - `buildSalePayload` menyertakan `appointmentId`, sehingga server menandai reservasi Selesai bersama transaksinya. Reservasi yang sudah Selesai/Dibatalkan tidak bisa dibuka lagi di Kasir.
- **Belum ada:** lama treatment dan jadwal kerja tiap stylist (satu reservasi memakai satu jam), dan badge jumlah reservasi Baru di navigasi.

## WhatsApp otomatis (`/whatsapp`)

Halaman dan menunya hanya muncul bila `GET /whatsapp` mengembalikan `enabled: true` (`visibleNav` di `components/layout/nav.ts`). Kodenya di `features/whatsapp/`; label, ringkasan status, dan jeda muat ulang ada di `whatsapp.ts` (beserta tesnya).

- **Nomor pengirim** (`connection-card.tsx`): status sambungan, QR yang diambil ulang selama menunggu scan, Ganti Nomor, dan Kirim pesan uji.
- **Pesan yang dikirim** (`message-settings.tsx`): centang per jenis pesan dan jam pengingat H-1.
- **Riwayat pesan** (`message-history.tsx`): saring per status, alasan gagal atau dilewati, dan Kirim Ulang.
- Banner **Mode uji** tampil selama server belum diatur `live`.
- `/reservasi` menampilkan peringatan bila nomor belum terhubung atau sedang dibatasi WhatsApp.

## Tanya Shafwah untuk kasir

Tombol **Tanya** di bar atas semua halaman (ikon di HP) membuka panel chat yang sama dengan milik pelanggan. Kodenya di `features/chat/`; `ChatPanel` dipakai bersama, sedangkan `staff-chat.tsx` mengatur versi kasir.

- **Muncul** hanya bila `GET /public/chat` mengembalikan `enabled: true`. Pesan dikirim ke `POST /chat` (wajib login, 60 pesan per akun per 15 menit).
- **Harga di kasir** (`menu-match.ts`). Chatbot punya daftar harga sendiri yang bisa tertinggal dari Menu & Harga. Karena itu di bawah jawaban ditampilkan harga resmi dari `GET /catalog` untuk menu yang dibahas:
  - menu dicocokkan dari kata di pertanyaan, atau dari nama menu di jawaban bila pertanyaannya tidak menyebut menu. Maksimal 6 menu;
  - menu atau paket nonaktif yang disebut chatbot diberi peringatan "jangan ditawarkan";
  - bila jawaban menyebut harga tetapi menunya tidak dikenali, kasir diingatkan mengecek Menu & Harga.
- **Percakapan** hanya ada di memori: tetap ada saat pindah halaman, hilang saat keluar atau halaman dimuat ulang. UUID sesi diteruskan pada setiap pesan agar chatbot dapat mengingat pertanyaan sebelumnya.
- **Reservasi.** Bila chatbot menawarkan reservasi atau pengguna memintanya, tombolnya membuka `/reservasi`.
- **Privasi.** Pertanyaan diproses layanan AI di luar salon, jadi panel mengingatkan kasir untuk tidak menulis nama atau nomor HP pelanggan.

## Tutup Kasir (`/tutup-kasir`, SCRUM-52)

Mockup 14 dan R6. Tanggal disimpan di `?tanggal=` (default hari ini; bisa mundur sampai 30 hari). Aturan form (hitungan, validasi, payload, laporan 58mm) ada di `features/tutup-kasir/closing.ts` dan diuji di `closing.test.ts`; server tetap menghitung ulang semuanya.

- **Ringkasan Penjualan.** Kartu Tunai/QRIS/Transfer (daftar ringkas di HP) dengan jumlah transaksi dan nominal setelah voucher. "Lihat N transaksi" membuka sheet daftar transaksi hari itu.
- **Kas Seharusnya di Laci** = modal awal + penjualan tunai − kas keluar.
  - Modal awal **Otomatis | Manual**. Otomatis langsung menampilkan nominal dan sumbernya ("Dari tutup kasir Rab, 2 Des"); Manual diketik. Pilihan terakhir diingat per perangkat (`useStoredBoolean`). Otomatis nonaktif sampai ada tutup kasir pertama.
  - Kas keluar opsional; bila diisi, keterangan wajib.
- **Cocokkan Non-Tunai.** Centang QRIS/Transfer hanya untuk metode yang ada transaksinya. Bila belum dicentang, simpan meminta konfirmasi.
- **Hitung Uang Fisik.** Nominal uang di laci, atau "Bantu hitung pecahan" (stepper 100.000–1.000 + koin) yang mengisinya. Kotak hasil Sesuai (hijau) / Lebih (biru) / Kurang (merah); catatan wajib bila ada selisih.
- **Draf otomatis.** Isian disimpan per tanggal di `localStorage` setelah kasir mengubah sesuatu, menggantikan tombol "Simpan Draf" di mockup. Draf dihapus setelah tersimpan.
- **Setelah ditutup:**
  - Ringkasan tersimpan (modal dan sumbernya, kas keluar, seharusnya, fisik, selisih, catatan, status pencocokan).
  - Peringatan bila ada transaksi setelah kasir ditutup. **Koreksi** hanya di hari yang sama.
  - "Cetak Laporan Harian" (struk 58mm lewat `PrintReceipt`, dengan pratinjau di xl) dan "Kembali ke Kasir".
- **Riwayat 7 Hari.** Tabel di md+, kartu di HP. Hari bertransaksi yang belum ditutup bisa dibuka dari sini.
- **Layout.** Ringkasan selebar halaman, lalu dua kolom mulai xl (1280). Di bawah xl satu kolom, dengan tombol simpan 56px yang menempel di bawah (di atas bottom nav di HP).
- **Navigasi.** Tutup Kasir ada di grup Operasional. Bottom nav HP memakai daftar path eksplisit (`BOTTOM_NAV_PATHS`), jadi tetap Kasir · Reservasi · Pelanggan · Dashboard; Tutup Kasir ada di "Lainnya".

## Format No. HP

Kolom No. HP mengikuti contoh formatnya saat diketik maupun ditempel (`components/phone-input.tsx`, fungsi murni di `lib/phone.ts`, diuji di `phone.test.ts`).

- Kolom biasa (form member, pelanggan baru di Catat Reservasi): `0812-3456-7890`, dikelompokkan 4-4-sisa, maksimal 15 digit. Tempelan `+62 812…` atau `62812…` menjadi `0812…`.
- Kolom dengan prefiks +62 tetap (formulir publik): `812-3456-7890`, dikelompokkan 3-4-sisa; `0`/`62` di depan dibuang.
- Kursor tetap di tempatnya saat mengedit di tengah nomor, dan Backspace tepat di belakang strip ikut menghapus digit di depannya.
- Strip hanya tampilan. Sebelum dikirim, nomor dinormalkan ke angka saja (`normalizePhone`), jadi data di database tidak berubah.

## Pemeriksaan

```bash
npm run typecheck -w frontend
npm run lint
npm run format:check
npm test -w frontend      # tes unit: payload, komisi, rekap komisi, struk, voucher, ulang tahun, keanggotaan, riwayat
npm run build -w frontend
```

Kontrak API dan contoh payload ada di `http://localhost:8080/docs/` atau `backend/docs/openapi.json`.
