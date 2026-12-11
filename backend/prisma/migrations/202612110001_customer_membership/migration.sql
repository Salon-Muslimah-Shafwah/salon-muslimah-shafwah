-- Pelanggan vs member: semua pelanggan lama menjadi pelanggan biasa (member_since NULL),
-- karena keanggotaan baru akan berbayar. Member ditandai dengan tanggal mulai (WIB).
ALTER TABLE "customer" ADD COLUMN "member_since" DATE;

-- Waktu terakhir tanggal lahir diisi/diubah (jam dinding WIB). Tanggal lahir hanya boleh
-- diubah lagi setelah 365 hari, kecuali koreksi di hari yang sama. NULL = belum pernah diubah.
ALTER TABLE "customer" ADD COLUMN "birth_date_changed_at" TIMESTAMP(6);
