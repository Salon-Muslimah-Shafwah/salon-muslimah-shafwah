import "dotenv/config";
import { db } from "../src/db.js";
import { hashPassword } from "../src/lib/password.js";
import { adminSchema } from "../src/lib/validation.js";

try {
  const data = adminSchema.parse({
    name: "Admin Shafwah",
    username: process.env.ADMIN_USERNAME,
    password: process.env.ADMIN_PASSWORD,
  });
  const password = await hashPassword(data.password);
  await db.admin.create({ data: { ...data, password, id: 1n } });
  console.log(
    "Admin tunggal berhasil dibuat. Login menggunakan ADMIN_USERNAME dan ADMIN_PASSWORD Anda.",
  );
} catch {
  console.error(
    "Admin gagal dibuat. Pastikan belum ada admin, migrasi sudah dijalankan, dan ADMIN_USERNAME serta ADMIN_PASSWORD valid (12 karakter, maksimal 72 byte).",
  );
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
