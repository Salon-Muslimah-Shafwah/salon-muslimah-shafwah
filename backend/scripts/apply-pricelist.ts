import "dotenv/config";
import { db } from "../src/db.js";
import pricelist2026 from "../src/data/pricelist-2026.json" with { type: "json" };
import pricelist2027 from "../src/data/pricelist-2027.json" with { type: "json" };
import { planPricelist, pricelistSchema } from "../src/lib/pricelist.js";
import { BIRTHDAY_TEMPLATE_NAME, wallTime } from "../src/lib/rules.js";

/**
 * npm run pricelist:apply              → hanya menampilkan perubahan
 * npm run pricelist:apply -- --terapkan → menyimpan perubahan (satu transaksi, aman diulang)
 * Tambahkan --daftar=2026 untuk memakai harga lama; tanpa itu yang dipakai pricelist 2027.
 */
const apply = process.argv.includes("--terapkan");
const lists: Record<string, unknown> = { "2026": pricelist2026, "2027": pricelist2027 };
const year = process.argv.find((arg) => arg.startsWith("--daftar="))?.slice(9) ?? "2027";
const rupiah = (values: number[]) => values.map((v) => v.toLocaleString("id-ID")).join("/");

/** Kategori 14–19 berarti "Transaksi Buku" di laporan, jadi kategori buatan salon dimulai di atasnya. */
const FIRST_FREE_CATEGORY = 100;

try {
  if (!lists[year]) throw new Error(`Daftar harga "${year}" tidak ada. Pilihan: 2026, 2027.`);
  const list = pricelistSchema.parse(lists[year]);
  const lines = await db
    .$transaction(
      async (tx) => {
        const log: string[] = [];
        const fresh = (await tx.treatmentCategory.count()) === 0;
        const treatments = await tx.treatment.findMany({ orderBy: { id: "asc" } });
        const packages = await tx.treatmentPackage.findMany({
          include: { items: { include: { treatment: true } } },
          orderBy: { id: "asc" },
        });
        const plan = planPricelist(
          list,
          treatments,
          packages.map((pack) => ({
            ...pack,
            contents: pack.items.map((item) => item.treatment.title),
          })),
        );

        const categories = new Map(
          (await tx.treatmentCategory.findMany({ orderBy: { id: "desc" } })).map((c) => [
            c.title,
            c.id,
          ]),
        );
        for (const title of new Set(list.menu.map((item) => item.kategori))) {
          if (categories.has(title)) continue;
          categories.set(title, (await tx.treatmentCategory.create({ data: { title } })).id);
          log.push(`+ kategori ${title}`);
        }
        if (fresh)
          await tx.$queryRaw`SELECT setval(pg_get_serial_sequence('treatment_category', 'id'), ${FIRST_FREE_CATEGORY}::bigint)::text`;

        const ids = new Map<string, bigint>();
        for (const { item, row, changed } of plan.menus) {
          const values = {
            title: item.nama,
            active: true,
            priceType: item.jenis,
            prices: JSON.stringify(item.harga),
            priceLabels: item.label ? JSON.stringify(item.label) : null,
          };
          if (!row) {
            const created = await tx.treatment.create({
              data: {
                ...values,
                categoryId: categories.get(item.kategori)!,
                staffCommissionType: "PERCENTAGE",
                staffCommissionValue: item.komisi,
              },
            });
            ids.set(item.nama, created.id);
            log.push(`+ ${item.nama} ${rupiah(item.harga)} (komisi ${item.komisi}%)`);
            continue;
          }
          ids.set(item.nama, row.id);
          if (!changed) continue;
          await tx.treatment.update({ where: { id: row.id }, data: values });
          log.push(`~ ${row.title} ${row.prices} → ${item.nama} ${rupiah(item.harga)}`);
        }
        for (const row of plan.retiredMenus) {
          await tx.treatment.update({ where: { id: row.id }, data: { active: false } });
          log.push(`- ${row.title} dinonaktifkan`);
        }

        for (const { item, row, changed } of plan.packs) {
          if (!changed) continue;
          const values = { title: item.nama, active: true, price: item.harga };
          const pack = row
            ? await tx.treatmentPackage.update({ where: { id: row.id }, data: values })
            : await tx.treatmentPackage.create({ data: values });
          await tx.treatmentPackageItem.deleteMany({ where: { packageId: pack.id } });
          await tx.treatmentPackageItem.createMany({
            data: item.isi.map((title) => ({ packageId: pack.id, treatmentId: ids.get(title)! })),
          });
          log.push(
            `${row ? "~" : "+"} ${item.nama} ${rupiah([item.harga])}: ${item.isi.join(", ")}`,
          );
        }
        for (const row of plan.retiredPackages) {
          await tx.treatmentPackage.update({ where: { id: row.id }, data: { active: false } });
          log.push(`- ${row.title} dinonaktifkan`);
        }

        // Database baru belum punya template promo ulang tahun (aturan Owner: 20%, 30 hari, tanpa smoothing).
        if (!(await tx.voucherTemplate.count({ where: { name: BIRTHDAY_TEMPLATE_NAME } }))) {
          const smoothing = [...ids]
            .filter(([name]) => /^smoothing\b/i.test(name))
            .map(([, id]) => id);
          if (!smoothing.length) throw new Error("Menu Smoothing tidak ada di pricelist.");
          await tx.voucherTemplate.create({
            data: {
              name: BIRTHDAY_TEMPLATE_NAME,
              active: true,
              createdAt: wallTime(),
              description: "Diskon ulang tahun member 20%, berlaku 30 hari. Tidak untuk smoothing.",
              discountType: "PERCENTAGE",
              discountValue: 20,
              minimumTransaction: 0,
              validityDays: 30,
              appliesToAll: true,
              treatments: { create: smoothing.map((treatmentId) => ({ treatmentId })) },
            },
          });
          log.push(`+ template ${BIRTHDAY_TEMPLATE_NAME}`);
        }
        if (!apply) throw Object.assign(new Error("simulasi"), { log });
        return log;
      },
      { timeout: 60_000 },
    )
    .catch((error: unknown) => {
      // Simulasi memakai jalur yang sama lalu dibatalkan, jadi hasilnya pasti sama dengan penerapannya.
      if (error instanceof Error && "log" in error) return error.log as string[];
      throw error;
    });

  console.log(lines.length ? lines.join("\n") : "Katalog sudah sesuai pricelist.");
  console.log(`\n${list.judul}, ${list.berlaku}: ${lines.length} perubahan.`);
  if (!apply) console.log("SIMULASI, belum disimpan. Jalankan lagi dengan -- --terapkan.");
  if (list.perlu_konfirmasi.length)
    console.log(`\nMasih perlu dipastikan ke Owner:\n- ${list.perlu_konfirmasi.join("\n- ")}`);
} catch (error) {
  console.error("Pricelist gagal diterapkan, tidak ada yang berubah.", error);
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
