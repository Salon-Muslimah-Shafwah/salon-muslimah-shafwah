# Deploy dengan Docker Compose

Satu folder untuk menjalankan seluruh aplikasi: **database** (PostgreSQL 18), **backend** (Express + Prisma), **web** (frontend yang disajikan Caddy, sekaligus reverse proxy ke backend), dan **chatbot** (opsional, dari repo `chatbot-salon`).

Cara yang sama dipakai di laptop (latihan) dan di home server. Di server cukup salin repo, isi `deploy/.env`, dan pindahkan backup database.

```
browser ──► web (Caddy :80/:443) ──► /api/*  ──► backend :8080 ──► db :5432
   │              ▲               └─► file statis frontend        └─► chatbot :8000 (opsional)
   └─► Cloudflare ─► tunnel (opsional, home server)
```

Dari luar hanya port web yang dibuka, atau tidak ada sama sekali bila memakai tunnel. Database, backend, dan chatbot hanya bisa diakses dari jaringan internal Docker.

## 1. Pasang Docker (sekali)

Ubuntu/Debian:

```bash
sudo apt install -y docker.io docker-compose-v2 docker-buildx
sudo usermod -aG docker $USER   # lalu logout/login supaya docker bisa dipakai tanpa sudo
```

## 2. Siapkan folder

```bash
git clone <repo salon-muslimah-shafwah>
git clone <repo chatbot-salon>          # opsional, di sebelah repo app (lihat CHATBOT_DIR)
cd salon-muslimah-shafwah/deploy
cp .env.example .env
```

Isi `.env`. Rahasia dibuat acak:

```bash
for key in POSTGRES_PASSWORD CHATBOT_TOKEN CHATBOT_ADMIN_TOKEN; do
  sed -i "s/^$key=.*/$key=$(openssl rand -hex 32)/" .env
done
```

Hal lain yang perlu diisi:

- `PUBLIC_URL`: alamat pelanggan yang dibuka di browser, termasuk skema dan port bila ada.
- `ADMIN_URL` dan `ADMIN_HOST`: alamat HTTPS dan hostname Kasir bila dipublikasikan lewat Cloudflare Access. Kosong saat diuji di localhost.
- `LLM_API_KEY`: API key LLM untuk chatbot, dari tim AI.
- `SALON_WHATSAPP`: nomor WhatsApp admin. Wajib bila chatbot dipakai, karena tanpa nomor ini chatbot tidak menawarkan tombol reservasi.

Tanpa chatbot: hapus `chatbot` dari `COMPOSE_PROFILES` dan kosongkan `CHATBOT_URL`.

Untuk Business Insight, clone repo `business-insight-salon` dan isi
`BUSINESS_INSIGHT_DIR` bila lokasinya berbeda dari `../../business-insight-salon`.
Arahkan `BUSINESS_INSIGHT_DATA_DIR` ke direktori privat berisi lima CSV wajib
sesuai README repo tersebut. Tambahkan `insight` ke `COMPOSE_PROFILES`, isi
`BUSINESS_INSIGHT_URL=http://business-insight:8000`, lalu buat dua nilai acak
yang berbeda untuk `BUSINESS_INSIGHT_PASSWORD` dan `BUSINESS_INSIGHT_JWT_SECRET`
dengan `openssl rand -hex 32`. Laporan CSV muncul di Dashboard setelah login
dan menampilkan tanggal data terakhir dari CSV.

## 3. Jalankan

```bash
docker compose up -d --build
docker compose ps        # tunggu sampai status healthy
```

Buka `PUBLIC_URL` (laptop: <http://localhost:8088>). Formulir publik ada di `/janji-temu`. Buka `/masuk` dan `/docs` lewat `ADMIN_URL` atau `localhost:8088` saat diuji lokal.

Saat start, backend menjalankan `prisma migrate deploy`, jadi migrasi baru ikut terpasang tiap update.

Start pertama chatbot butuh beberapa menit, karena harus mengunduh model embedding dan menyusun ChromaDB. Hasilnya disimpan di volume, jadi start berikutnya lebih cepat.

## 4. Isi data

**Salon sungguhan (mulai kosong).** Langkah lengkapnya ada di bagian 11. Buat akun Owner pertama:

```bash
docker compose exec -e ADMIN_USERNAME=<username> -e ADMIN_PASSWORD='<password kuat>' backend npm run admin:create
```

Akun lain (kasir, penguji) tidak perlu lewat server: Owner masuk ke aplikasi, klik nama akun → **Kelola akun** → **Tambah akun**. Setelah tidak dipakai, matikan saklar **Aktif** akun itu.

Isi menu dan paket 2027 dengan `npm run pricelist:apply` (bagian 11), atau isi sendiri dari aplikasi: stylist di **Kelola → Stylist**, menu dan paket di **Kelola → Menu & Harga**, dan voucher ulang tahun di **Pelanggan → Atur voucher**. Kasir baru bisa dipakai setelah ada minimal satu stylist dan satu menu aktif.

**Data contoh (demo).** Pulihkan dump database lain, misalnya `shafwah_dev`:

```bash
pg_dump -Fc -d <url database sumber> -f demo.dump                 # di mesin sumber
docker compose exec -T db pg_restore --clean --if-exists --no-owner -U shafwah -d shafwah < demo.dump
docker compose restart backend                                    # migrasi yang belum ada ikut dipasang
```

Jangan memulihkan dump database sumber `shafwah_be`; itu data asli yang tidak boleh dipakai di sini.

## 5. Backup dan pemulihan

```bash
./backup.sh          # simpan database yang sedang dipakai (DB_NAME) ke backups/
./backup.sh uji      # pulihkan backup terbaru ke database sementara dan bandingkan jumlah barisnya
```

Untuk memulihkan sungguhan, pakai `pg_restore` seperti data contoh di atas, dengan nama database sesuai `DB_NAME`. Simpan backup di luar server juga. Folder `backups/` tidak di-commit.

Backup otomatis tiap malam (simpan 14 hari terakhir): jalankan `crontab -e`, lalu tambahkan satu baris ini. Sesuaikan foldernya.

```cron
15 21 * * * $HOME/salon-muslimah-shafwah/deploy/backup.sh >> $HOME/backup-shafwah.log 2>&1
```

Baris cron lama yang menulis `pg_dump ... shafwah` harus diganti, karena ia tetap mem-backup database `shafwah` walau `DB_NAME` sudah pindah.

## 6. Update aplikasi

```bash
git pull
docker compose up -d --build
```

Knowledge base chatbot ikut diperbarui saat repo `chatbot-salon` di-`git pull` lalu image-nya di-build ulang: `docker compose up -d --build chatbot`.

### GitHub Actions

Mulai pekerjaan di feature branch dari `development`, lalu buka pull request
kembali ke `development`. Setelah tes dan review beres, buka pull request
`development` ke `main` untuk rilis. Ketiga repo menjalankan CI pada pull
request ke `development` dan `main`, juga saat ada push ke kedua branch.
Push atau merge ke `main` menjalankan CI lalu deploy ke VPS setelah tes
lulus. Untuk mengulang deploy, jalankan workflow `CI/CD` dari tab **Actions**
dengan branch `main`.

Setiap repo memakai secret `DEPLOY_SSH_KEY` sendiri dan variabel
`DEPLOY_HOST` serta `DEPLOY_KNOWN_HOSTS`. Key SSH di VPS dibatasi ke
`/usr/local/bin/shafwah-deploy` dengan argumen `web`, `chatbot`, atau
`insight` sesuai repo. Skrip tersebut dipasang dari `deploy/ci-deploy.sh`.
Skrip memverifikasi commit terhadap `origin/main`, mengunci deploy bergantian,
dan menunggu health check Compose. Key baca repo, `deploy/.env`, dan CSV
tetap disimpan di VPS.

## 7. Pindah dari laptop ke home server

Urutannya dibuat supaya aplikasi tidak pernah online dengan kata sandi demo.

1. **Laptop:** buka aplikasi, klik nama akun di kanan atas → **Akun & kata sandi**, lalu ganti dengan kata sandi kuat. Kata sandi ikut tersimpan di backup.
2. **Laptop:** buat backup (bagian 5), lalu salin file `.dump` dan `deploy/.env` ke server, mis. dengan `scp`.
3. **Server:** pasang Docker (bagian 1) dan clone kedua repo (bagian 2). Taruh `.env` di folder `deploy/`.
4. **Server:** sesuaikan `.env`. Jangan nyalakan tunnel dulu.
   - `PUBLIC_URL`: alamat pelanggan, mis. `https://shafwah.domainmu.com`. Isi `ADMIN_URL` dan `ADMIN_HOST` sesuai bagian 8.
   - `CHATBOT_DIR`: lokasi repo chatbot di server, biasanya `../../chatbot-salon`.
5. **Server:** `docker compose up -d --build`, lalu pulihkan backup (bagian 4, "Data contoh").
6. **Server:** nyalakan akses online (bagian 8).
7. Buka `PUBLIC_URL` dari HP dengan data seluler dan coba reservasi. Lalu buka `ADMIN_URL` sebagai staf, cek reservasinya, dan coba satu transaksi. Terakhir, pasang backup otomatis (bagian 5).

## 8. HTTPS dan akses dari perangkat lain

Cookie login memakai atribut `Secure` (`NODE_ENV=production`). Browser hanya mengizinkannya di **HTTPS** atau di **localhost**. Jadi tablet kasir atau HP lain harus membuka aplikasi lewat HTTPS. Database tidak pernah dibuka keluar.

### Cloudflare Tunnel (disarankan)

Tidak perlu membuka port di router. Syaratnya satu domain yang DNS-nya sudah di Cloudflare. Aplikasi memakai **subdomain baru**, jadi web yang sudah ada di domain itu tidak berubah.

1. Di dashboard Cloudflare, buka **Zero Trust → Networks → Tunnels → Create a tunnel**, pilih **Cloudflared**, dan beri nama `shafwah`. Buat tunnel baru walau domain itu sudah punya tunnel lain. (Nama menu bisa sedikit berbeda.)
2. Dari perintah pemasangan yang ditampilkan, salin **token**-nya saja (teks panjang setelah `--token`). Token ini rahasia.
3. Tambahkan dua hostname dengan path kosong dan service `HTTP` ke `web:80`.
   - `shafwah.domainmu.com` untuk pelanggan.
   - `kasir.domainmu.com` untuk Kasir. Lindungi seluruh hostname ini dengan aplikasi Cloudflare Access, buat aturan **Allow** untuk email staf, lalu aktifkan **Protect with Access** pada pengaturan origin di rute tunnel Kasir. Pertahankan hostname asli saat meneruskan request ke Caddy.

   Cloudflare otomatis menambah record DNS untuk kedua subdomain.

4. Isi `deploy/.env` di server:

   ```bash
   PUBLIC_URL=https://shafwah.domainmu.com
   ADMIN_URL=https://kasir.domainmu.com
   ADMIN_HOST=kasir.domainmu.com
   COMPOSE_PROFILES=chatbot,tunnel
   TUNNEL_TOKEN=<token>
   ```

   `SITE_ADDRESS=:80` dan `HTTP_BIND=127.0.0.1` dibiarkan.

5. Jalankan `docker compose up -d --build`, lalu cek `docker compose ps tunnel` sampai `healthy`. Dari jendela privat, pastikan `/masuk` dan `/kasir` di hostname pelanggan mengembalikan `404`, dan hostname Kasir meminta verifikasi Cloudflare Access sebelum menampilkan login Kasir.

**Supaya web lain di domain yang sama aman,** jangan mengubah:

- record DNS yang sudah ada (`domainmu.com`, `www`, dan lainnya). Bila Cloudflare bilang record `shafwah` sudah ada, pilih nama subdomain lain;
- pengaturan yang berlaku untuk seluruh domain, seperti mode SSL/TLS, Page/Cache Rules, atau WAF.

**Membatalkan:** hapus `tunnel` dari `COMPOSE_PROFILES`, jalankan `docker compose --profile tunnel rm -sf tunnel`, lalu hapus tunnel dan kedua record DNS di Cloudflare.

### Pilihan lain

- **Tanpa domain: Tailscale Funnel.** Gratis, HTTPS, dan alamatnya tetap (`https://<nama-server>.<tailnet>.ts.net`). Pasang Tailscale di server, jalankan `sudo tailscale funnel --bg 8088`, lalu isi `PUBLIC_URL` dengan alamat yang ditampilkan.
- **Domain + port 80/443 router dibuka.** Isi `SITE_ADDRESS` dengan domain, `HTTP_BIND=0.0.0.0`, `HTTP_PORT=80`, `HTTPS_PORT=443`. Caddy otomatis mengambil sertifikat Let's Encrypt.

Kedua alternatif ini menyajikan halaman publik. Kalau akses staf harus dibatasi sebelum halaman login, gunakan konfigurasi Tunnel dan Access di atas.

## 9. Perintah berguna

```bash
docker compose logs -f backend          # log (juga web, chatbot, db)
docker compose restart backend
docker compose down                     # hentikan; data tetap di volume
docker compose down -v                  # HAPUS SEMUA DATA (volume) — hati-hati
```

## 10. WhatsApp otomatis (opsional)

Mengabari pelanggan saat reservasinya diterima, ditolak, atau diubah, dan mengingatkan sehari sebelumnya. Pengirimnya service `whatsapp` ([WAHA](https://waha.devlike.pro)), yang login seperti WhatsApp Web dan memakai memori sekitar 500 MB.

> **Ini bukan jalur resmi WhatsApp.** Nomor yang dipakai bisa dibatasi atau diblokir, walau pesannya sedikit. Minta izin pemilik nomor dulu, dan pakai nomor yang sudah lama aktif, bukan kartu baru.

### Menyalakan

1. Isi `deploy/.env`. Kunci API dibuat acak:

   ```bash
   sed -i "s/^WHATSAPP_API_KEY=.*/WHATSAPP_API_KEY=$(openssl rand -hex 32)/" .env
   ```

   ```bash
   COMPOSE_PROFILES=chatbot,whatsapp        # tambahkan ke profile yang sudah ada
   WHATSAPP_URL=http://whatsapp:3000
   WHATSAPP_MODE=test
   WHATSAPP_TEST_NUMBERS=<nomor HP untuk uji coba>
   ```

2. `docker compose up -d`, lalu tunggu `docker compose ps whatsapp` sampai `healthy`.
3. Di aplikasi, buka **Kelola → WhatsApp → Tampilkan QR**, lalu scan dari HP: WhatsApp → Perangkat tertaut → Tautkan perangkat.
4. Coba **Kirim pesan uji**, lalu konfirmasi satu reservasi dengan nomor uji.
5. Bila semuanya benar **dan databasenya data salon sungguhan**, ubah `WHATSAPP_MODE=live` dan jalankan `docker compose up -d backend`.

Jangan memakai `live` dengan data contoh: nomor karangan bisa saja milik orang lain.

### Konfirmasi pelanggan dan batal otomatis

Booking dari website langsung mendapat pesan berisi tautan `PUBLIC_URL/konfirmasi/...`. Booking batal otomatis, dan pelanggannya dikabari, bila:

- admin belum mengonfirmasi dalam 24 jam, atau jadwalnya tinggal 30 menit;
- admin sudah mengonfirmasi, tetapi pelanggan belum menekan tautannya 24 jam setelah pesannya terkirim.

Batal karena lewat 24 jam hanya diproses pukul 08.00–20.00. Tidak ada yang dibatalkan bila WhatsApp tidak tersambung atau nomornya di luar nomor uji. Matikan lewat **Kelola → WhatsApp → Batal otomatis 24 jam**. Sebelum pindah ke mode `live`, konfirmasi dulu booking lama yang masih Baru supaya tidak ikut batal.

### Mengganti nomor

Buka **Kelola → WhatsApp → Ganti Nomor**, lalu scan dengan HP nomor baru. Pesan yang belum terkirim menunggu di antrean dan dikirim dari nomor baru.

### Bila bermasalah

| Yang terlihat                         | Yang dilakukan                                                                                                              |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Gateway mati                          | `docker compose up -d whatsapp`, lalu lihat `docker compose logs whatsapp`                                                  |
| Belum terhubung                       | Tampilkan QR dan scan lagi. QR berlaku sekitar dua menit                                                                    |
| Dibatasi WhatsApp                     | Jangan scan ulang atau ganti-ganti perangkat. Antrean berhenti sendiri; kabari pelanggan lewat tombol WhatsApp di Reservasi |
| Gagal, "tidak ada kepastian terkirim" | Cek chat di HP. Tekan **Kirim Ulang** hanya bila pesannya memang belum ada                                                  |

Pesan yang tertahan lebih dari 12 jam tidak dikirim lagi. Perangkat tertaut keluar sendiri bila HP utamanya lama tidak aktif, jadi scan ulang bila itu terjadi.

### Keamanan

- Volume `whatsapp-sessions` memberi akses penuh ke akun WhatsApp yang login. Jangan disalin, dibagikan, atau dimasukkan ke backup. Saat pindah server, cukup scan QR lagi di sana.
- Port gateway tidak dibuka keluar, dashboard-nya dimatikan, dan penyimpanan isi chat, grup, serta kontak dimatikan.
- **Berhenti memakai:** di HP, keluarkan perangkat ini dari Perangkat tertaut. Lalu kosongkan `WHATSAPP_URL`, hapus `whatsapp` dari `COMPOSE_PROFILES`, dan jalankan `docker compose --profile whatsapp rm -sf whatsapp` serta `docker compose up -d backend`.

## 11. Mulai dengan database salon sungguhan

Database demo tidak dikosongkan. Database salon dibuat terpisah di container yang sama, jadi selalu bisa kembali ke demo. Semua perintah dijalankan dari folder `deploy/`.

1. Backup database demo: `./backup.sh`.
2. Buat database kosong: `docker compose exec db createdb -U shafwah shafwah_salon`.
3. Ubah `.env`, lalu jalankan `docker compose up -d backend`. Tabelnya dibuat otomatis saat backend start.

   ```bash
   DB_NAME=shafwah_salon
   DEMO_DATA=false
   WHATSAPP_MODE=test
   ```

   `DEMO_DATA=false` menghilangkan label "data contoh" dan panel Business Insight dari CSV, dan mengizinkan WhatsApp `live`. **Jangan isi `false` selama `DB_NAME` masih database demo.**

4. Buat akun Owner dengan `admin:create` (bagian 4). Pelanggan "Pelanggan Umum" untuk tamu tanpa data ikut dibuat.
5. Isi menu dan paket 2027. Perintah pertama hanya menampilkan, yang kedua menyimpan. Aman diulang.

   ```bash
   docker compose exec backend npm run pricelist:apply
   docker compose exec backend npm run pricelist:apply -- --terapkan
   ```

6. Di aplikasi, tambahkan stylist (**Kelola → Stylist**), akun kasir (**Kelola akun**), pengaturan gaji, dan pelanggan lama yang masih member. Komisi menu baru dari pricelist masih usulan, jadi cek dengan Owner di **Menu & Harga** sebelum transaksi pertama.
7. Latihan satu hari: booking dari HP, terima, bayar di Kasir, tutup kasir, lalu cek Dashboard dan Komisi. Setelah selesai, jalankan `./backup.sh` dan `./backup.sh uji`.
8. Sebelum hari pertama, buang data latihan dengan membuat database baru (mis. `shafwah_2027`) dan mengulang langkah 2–6.
9. Ubah `WHATSAPP_MODE=live` hanya setelah pemilik nomor setuju dan langkah 1–8 selesai (bagian 10).

Prakiraan 7 hari di Dashboard baru muncul setelah ada 56 hari transaksi. Sebelum itu tertulis "Data belum cukup".

**Kembali ke demo:** isi `DB_NAME=shafwah` dan `DEMO_DATA=true`, lalu `docker compose up -d backend`.

## SEO dan domain resmi

Biarkan `SEO_SITE_URL` kosong selama memakai Quick Tunnel atau localhost agar halaman publik memiliki `noindex`. Setelah domain resmi HTTPS tersedia, isi `PUBLIC_URL` dan `SEO_SITE_URL` dengan origin yang sama di `deploy/.env`, lalu rebuild web (`docker compose up -d --build web`). Build menghasilkan canonical, metadata berbagi, sitemap.xml, dan robots.txt untuk domain tersebut. Verifikasi domain di Google Search Console, periksa kedua URL publik dan kirim `/sitemap.xml`. Jangan isi domain admin.
