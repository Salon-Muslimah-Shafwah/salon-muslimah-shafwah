# Deploy dengan Docker Compose

Satu folder untuk menjalankan seluruh aplikasi: **database** (PostgreSQL 18), **backend** (Express + Prisma), **web** (frontend yang disajikan Caddy, sekaligus reverse proxy ke backend), dan **chatbot** (opsional, dari repo `chatbot-salon`).

Cara yang sama dipakai di laptop (latihan) dan di home server. Di server cukup salin repo, isi `deploy/.env`, dan pindahkan backup database.

```
browser ──► web (Caddy :80/:443) ──► /api/*  ──► backend :8080 ──► db :5432
                                  └─► file statis frontend        └─► chatbot :8000 (opsional)
```

Dari luar hanya port web yang dibuka. Database, backend, dan chatbot hanya bisa diakses dari jaringan internal Docker.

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

- `PUBLIC_URL`: alamat yang dibuka di browser, harus persis sama.
- `LLM_API_KEY`: API key LLM untuk chatbot, dari tim AI.
- `SALON_WHATSAPP`: nomor WhatsApp admin. Wajib bila chatbot dipakai, karena tanpa nomor ini chatbot tidak menawarkan tombol reservasi.

Tanpa chatbot: hapus `chatbot` dari `COMPOSE_PROFILES` dan kosongkan `CHATBOT_URL`.

## 3. Jalankan

```bash
docker compose up -d --build
docker compose ps        # tunggu sampai status healthy
```

Buka `PUBLIC_URL` (laptop: <http://localhost:8088>). Halaman publik reservasi ada di `/janji-temu`, dokumentasi API di `/docs`.

Saat start, backend menjalankan `prisma migrate deploy`, jadi migrasi baru ikut terpasang tiap update.

Start pertama chatbot butuh beberapa menit, karena harus mengunduh model embedding dan menyusun ChromaDB. Hasilnya disimpan di volume, jadi start berikutnya lebih cepat.

## 4. Isi data

**Salon sungguhan (mulai kosong).** Buat akun admin:

```bash
docker compose exec -e ADMIN_USERNAME=<username> -e ADMIN_PASSWORD='<password kuat>' backend npm run admin:create
```

Menu, stylist, dan template voucher bisa diisi dari aplikasi (Menu & Harga, Penggajian, dan seterusnya).

**Data contoh (demo).** Pulihkan dump database lain, misalnya `shafwah_dev`:

```bash
pg_dump -Fc -d <url database sumber> -f demo.dump                 # di mesin sumber
docker compose exec -T db pg_restore --clean --if-exists --no-owner -U shafwah -d shafwah < demo.dump
docker compose restart backend                                    # migrasi yang belum ada ikut dipasang
```

Jangan memulihkan dump database sumber `shafwah_be`; itu data asli yang tidak boleh dipakai di sini.

## 5. Backup dan pemulihan

```bash
mkdir -p backups
docker compose exec -T db pg_dump -Fc -U shafwah shafwah > backups/shafwah-$(date +%F).dump
```

Pulihkan seperti data contoh di atas. Simpan backup di luar server juga. Folder `backups/` tidak di-commit.

## 6. Update aplikasi

```bash
git pull
docker compose up -d --build
```

Knowledge base chatbot ikut diperbarui saat repo `chatbot-salon` di-`git pull` lalu image-nya di-build ulang: `docker compose up -d --build chatbot`.

## 7. Pindah dari laptop ke home server

1. Di laptop, buat backup (langkah 5).
2. Di server: pasang Docker, clone kedua repo, dan salin `deploy/.env` dari laptop.
3. Sesuaikan `.env` server:
   - `PUBLIC_URL` dan `SITE_ADDRESS` ke domain;
   - `HTTP_BIND=0.0.0.0`, `HTTP_PORT=80`, `HTTPS_PORT=443`.
4. `docker compose up -d --build`, lalu pulihkan backup (langkah 4/5).

## 8. HTTPS dan akses dari perangkat lain

Cookie login memakai atribut `Secure` (`NODE_ENV=production`). Browser hanya mengizinkannya di **HTTPS** atau di **localhost**. Jadi tablet kasir atau HP lain harus membuka aplikasi lewat HTTPS. Ada dua pilihan untuk home server:

- **Domain + port 80/443 terbuka.** Isi `SITE_ADDRESS` dengan domain, dan Caddy otomatis mengambil sertifikat Let's Encrypt.
- **Cloudflare Tunnel** (tanpa membuka port di router). Jalankan `cloudflared` yang mengarah ke `http://localhost:${HTTP_PORT}`. Isi `PUBLIC_URL` dengan alamat HTTPS dari tunnel, dan biarkan `SITE_ADDRESS=:80`.

Untuk firewall, cukup buka port web (80/443) atau tidak sama sekali bila memakai tunnel. Database tidak pernah dibuka keluar.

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
