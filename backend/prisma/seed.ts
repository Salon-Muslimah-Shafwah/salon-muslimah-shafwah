import "dotenv/config";
import { db } from "../src/db.js";
import { hashPassword } from "../src/lib/password.js";
import { wallTime } from "../src/lib/rules.js";

async function seed() {
  const password = process.env.SEED_DEMO_PASSWORD;
  if (process.env.NODE_ENV === "production" || !password || password.length < 12)
    throw new Error("Seed hanya untuk pengembangan. Isi SEED_DEMO_PASSWORD minimal 12 karakter.");
  const [result] = await db.$queryRaw<{ occupied: boolean }[]>`
    SELECT EXISTS (
      SELECT 1 FROM admin
      UNION ALL SELECT 1 FROM customer
      UNION ALL SELECT 1 FROM staff
      UNION ALL SELECT 1 FROM treatment
      UNION ALL SELECT 1 FROM treatment_category
      UNION ALL SELECT 1 FROM treatment_package
      UNION ALL SELECT 1 FROM treatment_package_items
      UNION ALL SELECT 1 FROM customer_transaction
      UNION ALL SELECT 1 FROM customer_transaction_item
      UNION ALL SELECT 1 FROM staff_payroll
      UNION ALL SELECT 1 FROM staff_payroll_setting
      UNION ALL SELECT 1 FROM staff_payroll_bonus
      UNION ALL SELECT 1 FROM staff_payroll_deduction
      UNION ALL SELECT 1 FROM finance_expense
      UNION ALL SELECT 1 FROM finance_category
      UNION ALL SELECT 1 FROM recurring_expense
      UNION ALL SELECT 1 FROM monthly_budget
      UNION ALL SELECT 1 FROM cash_reconciliation
      UNION ALL SELECT 1 FROM voucher_template
      UNION ALL SELECT 1 FROM voucher_template_treatment_ids
      UNION ALL SELECT 1 FROM voucher_template_package_ids
      UNION ALL SELECT 1 FROM member_voucher
      UNION ALL SELECT 1 FROM member_voucher_treatment_ids
      UNION ALL SELECT 1 FROM member_voucher_package_ids
    ) AS occupied`;
  if (result.occupied)
    throw new Error("Seed hanya boleh dijalankan pada tabel operasional PDF yang kosong.");
  const oldSettings = await db.businessSettings.findUnique({ where: { id: 1 } });
  if (oldSettings && !oldSettings.demoMode)
    throw new Error("Seed ditolak pada database operasional lama.");
  const hash = await hashPassword(password);
  await db.$transaction(async (tx) => {
    await tx.admin.create({
      data: { id: 1n, name: "Admin Demo", username: "admin", password: hash, isOwner: true },
    });
    await tx.staff.create({ data: { name: "Staf Demo", active: true, role: "Stylist" } });
    await tx.customer.create({
      data: {
        name: "Pelanggan Demo",
        address: "Data pengembangan",
        phoneNumber: "620000000001",
        lastVisitDate: wallTime(),
        visitCount: 0,
        totalVisitCount: 0,
      },
    });
    const category = await tx.treatmentCategory.create({ data: { title: "Contoh Perawatan" } });
    await tx.treatment.create({
      data: {
        title: "Treatment Demo",
        categoryId: category.id,
        active: true,
        priceType: "Fixed",
        prices: "[50000]",
        staffCommissionType: "PERCENTAGE",
        staffCommissionValue: 10,
      },
    });
  });
  console.log(
    "Seed selesai. Login username admin dengan SEED_DEMO_PASSWORD. Tidak ada transaksi historis yang dibuat.",
  );
}
seed()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : "Seed gagal.");
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
