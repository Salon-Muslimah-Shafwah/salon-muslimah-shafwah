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

Lalu isi dari aplikasi: stylist di **Kelola → Stylist**, menu dan paket di **Kelola → Menu & Harga**, dan voucher ulang tahun di **Pelanggan → Atur voucher**. Kasir baru bisa dipakai setelah ada minimal satu stylist dan satu menu aktif.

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

Backup otomatis tiap malam (simpan 14 hari terakhir): jalankan `crontab -e`, lalu tambahkan satu baris ini. Sesuaikan foldernya.

```cron
15 21 * * * cd $HOME/salon-muslimah-shafwah/deploy && mkdir -p backups && docker compose exec -T db pg_dump -Fc -U shafwah shafwah > backups/shafwah-$(date +\%F).dump && find backups -name 'shafwah-*.dump' -mtime +14 -delete
```

## 6. Update aplikasi

```bash
git pull
docker compose up -d --build
```

Knowledge base chatbot ikut diperbarui saat repo `chatbot-salon` di-`git pull` lalu image-nya di-build ulang: `docker compose up -d --build chatbot`.

## 7. Pindah dari laptop ke home server

Urutannya dibuat supaya aplikasi tidak pernah online dengan kata sandi demo.

1. **Laptop:** buka aplikasi, klik nama akun di kanan atas → **Akun & kata sandi**, lalu ganti dengan kata sandi kuat. Kata sandi ikut tersimpan di backup.
2. **Laptop:** buat backup (bagian 5), lalu salin file `.dump` dan `deploy/.env` ke server, mis. dengan `scp`.
3. **Server:** pasang Docker (bagian 1) dan clone kedua repo (bagian 2). Taruh `.env` di folder `deploy/`.
4. **Server:** sesuaikan `.env`. Jangan nyalakan tunnel dulu.
   - `PUBLIC_URL`: alamat publik, mis. `https://shafwah.domainmu.com`.
   - `CHATBOT_DIR`: lokasi repo chatbot di server, biasanya `../../chatbot-salon`.
5. **Server:** `docker compose up -d --build`, lalu pulihkan backup (bagian 4, "Data contoh").
6. **Server:** nyalakan akses online (bagian 8).
7. Buka `PUBLIC_URL` dari HP dengan data seluler, masuk, dan coba satu transaksi. Terakhir, pasang backup otomatis (bagian 5).

## 8. HTTPS dan akses dari perangkat lain

Cookie login memakai atribut `Secure` (`NODE_ENV=production`). Browser hanya mengizinkannya di **HTTPS** atau di **localhost**. Jadi tablet kasir atau HP lain harus membuka aplikasi lewat HTTPS. Database tidak pernah dibuka keluar.

### Cloudflare Tunnel (disarankan)

Tidak perlu membuka port di router. Syaratnya satu domain yang DNS-nya sudah di Cloudflare. Aplikasi memakai **subdomain baru**, jadi web yang sudah ada di domain itu tidak berubah.

1. Di dashboard Cloudflare, buka **Zero Trust → Networks → Tunnels → Create a tunnel**, pilih **Cloudflared**, dan beri nama `shafwah`. Buat tunnel baru walau domain itu sudah punya tunnel lain. (Nama menu bisa sedikit berbeda.)
2. Dari perintah pemasangan yang ditampilkan, salin **token**-nya saja (teks panjang setelah `--token`). Token ini rahasia.
3. Tambahkan alamat publik (_public hostname_):
   - subdomain `shafwah`, domain pilih domainmu, path kosong;
   - service `HTTP`, URL `web:80`.

   Cloudflare otomatis menambah satu record DNS untuk subdomain itu.

4. Isi `deploy/.env` di server:

   ```bash
   PUBLIC_URL=https://shafwah.domainmu.com
   COMPOSE_PROFILES=chatbot,tunnel
   TUNNEL_TOKEN=<token>
   ```

   `SITE_ADDRESS=:80` dan `HTTP_BIND=127.0.0.1` dibiarkan.

5. `docker compose up -d`, lalu cek `docker compose ps tunnel` sampai `healthy`.

**Supaya web lain di domain yang sama aman,** jangan mengubah:

- record DNS yang sudah ada (`domainmu.com`, `www`, dan lainnya). Bila Cloudflare bilang record `shafwah` sudah ada, pilih nama subdomain lain;
- pengaturan yang berlaku untuk seluruh domain, seperti mode SSL/TLS, Page/Cache Rules, atau WAF.

**Membatalkan:** hapus `tunnel` dari `COMPOSE_PROFILES`, jalankan `docker compose --profile tunnel rm -sf tunnel`, lalu hapus tunnel dan record DNS `shafwah` di Cloudflare.

### Pilihan lain

- **Tanpa domain: Tailscale Funnel.** Gratis, HTTPS, dan alamatnya tetap (`https://<nama-server>.<tailnet>.ts.net`). Pasang Tailscale di server, jalankan `sudo tailscale funnel --bg 8088`, lalu isi `PUBLIC_URL` dengan alamat yang ditampilkan.
- **Domain + port 80/443 router dibuka.** Isi `SITE_ADDRESS` dengan domain, `HTTP_BIND=0.0.0.0`, `HTTP_PORT=80`, `HTTPS_PORT=443`. Caddy otomatis mengambil sertifikat Let's Encrypt.

## 9. Perintah berguna

```bash
docker compose logs -f backend          # log (juga web, chatbot, db)
docker compose restart backend
docker compose down                     # hentikan; data tetap di volume
docker compose down -v                  # HAPUS SEMUA DATA (volume) — hati-hati
```
