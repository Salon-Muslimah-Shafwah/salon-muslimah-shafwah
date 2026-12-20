import "dotenv/config";
import { db } from "../src/db.js";
import { hashPassword } from "../src/lib/password.js";
import { wallTime } from "../src/lib/rules.js";
import { adminSchema } from "../src/lib/validation.js";

const GENERAL_CUSTOMER = "Pelanggan Umum";

try {
  const data = adminSchema.parse({
    name: "Admin Shafwah",
    username: process.env.ADMIN_USERNAME,
    password: process.env.ADMIN_PASSWORD,
  });
  const password = await hashPassword(data.password);
  await db.$transaction(async (tx) => {
    await tx.admin.create({ data: { ...data, password, id: 1n, isOwner: true } });
    // Kasir mencatat tamu tanpa data pelanggan atas nama ini, jadi harus ada sejak hari pertama.
    const general = await tx.customer.findFirst({
      where: { name: { startsWith: GENERAL_CUSTOMER, mode: "insensitive" } },
    });
    if (!general)
      await tx.customer.create({
        data: {
          name: GENERAL_CUSTOMER,
          address: "-",
          phoneNumber: "-",
          lastVisitDate: wallTime(),
          visitCount: 0,
          totalVisitCount: 0,
        },
      });
  });
  console.log(
    "Akun Owner pertama berhasil dibuat. Akun lain ditambah dari menu Kelola akun. Login menggunakan ADMIN_USERNAME dan ADMIN_PASSWORD Anda.",
  );
} catch {
  console.error(
    "Admin gagal dibuat. Pastikan belum ada akun Owner, migrasi sudah dijalankan, dan ADMIN_USERNAME serta ADMIN_PASSWORD valid (12 karakter, maksimal 72 byte).",
  );
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
