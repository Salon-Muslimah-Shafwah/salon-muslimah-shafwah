import "dotenv/config";
import { db } from "../src/server/db";
import { hashPassword } from "../src/lib/password";
import { jakartaParts } from "../src/lib/rules";
import { createSale } from "../src/server/services/sales";

async function seed() {
  const password = process.env.SEED_DEMO_PASSWORD;
  if (process.env.NODE_ENV === "production" || !password || password.length < 12) {
    throw new Error("Seed hanya untuk pengembangan. Isi SEED_DEMO_PASSWORD minimal 12 karakter.");
  }
  const existing = await db.businessSettings.findUnique({ where: { id: 1 } });
  if (existing && !existing.demoMode)
    throw new Error("Seed ditolak karena database bukan lingkungan demo.");
  const passwordHash = await hashPassword(password);
  await db.businessSettings.upsert({ where: { id: 1 }, create: { id: 1 }, update: {} });
  for (const [name, discountBps] of [
    ["REGULAR", 0],
    ["SILVER", 500],
    ["GOLD", 1000],
  ] as const) {
    await db.membershipTier.upsert({
      where: { name },
      create: { id: name.toLowerCase(), name, discountBps },
      update: {},
    });
  }
  const staffAccounts = [
    {
      id: "owner-demo",
      name: "Pemilik Demo",
      role: "OWNER" as const,
      email: "owner@shafwah.example",
    },
    {
      id: "cashier-demo-1",
      name: "Kasir Demo 1",
      role: "CASHIER" as const,
      email: "kasir1@shafwah.example",
    },
    {
      id: "cashier-demo-2",
      name: "Kasir Demo 2",
      role: "ADMIN" as const,
      email: "kasir2@shafwah.example",
    },
    ...Array.from({ length: 4 }, (_, i) => ({
      id: `therapist-demo-${i + 1}`,
      name: `Terapis Demo ${i + 1}`,
      role: "THERAPIST" as const,
      email: `terapis${i + 1}@shafwah.example`,
    })),
  ];
  for (const user of staffAccounts) {
    await db.user.upsert({
      where: { id: user.id },
      create: {
        ...user,
        passwordHash,
        ...(user.role === "THERAPIST" ? { staff: { create: { id: user.id } } } : {}),
      },
      update: {},
    });
  }
  const menu = [
    ["Rambut", "Potong dan tata rambut", 75000, 45],
    ["Rambut", "Creambath", 95000, 60],
    ["Rambut", "Hair spa", 150000, 90],
    ["Rambut", "Masker rambut", 120000, 60],
    ["Wajah", "Facial dasar", 150000, 60],
    ["Wajah", "Facial hidrasi", 200000, 90],
    ["Wajah", "Pijat wajah", 85000, 30],
    ["Tubuh", "Pijat relaksasi", 175000, 90],
    ["Tubuh", "Lulur tubuh", 150000, 60],
    ["Tubuh", "Perawatan punggung", 125000, 45],
    ["Tangan dan kaki", "Manikur", 75000, 45],
    ["Tangan dan kaki", "Pedikur", 95000, 60],
  ] as const;
  for (const [index, [categoryName, name, price, duration]] of menu.entries()) {
    const category = await db.serviceCategory.upsert({
      where: { name: categoryName },
      create: { name: categoryName },
      update: {},
    });
    const service = await db.service.upsert({
      where: { id: `service-${index + 1}` },
      create: {
        id: `service-${index + 1}`,
        categoryId: category.id,
        name,
        price,
        duration,
        description: `Contoh layanan ${name.toLowerCase()}. Deskripsi dan harga perlu disesuaikan oleh pengelola.`,
      },
      update: {},
    });
    for (let i = 1; i <= 4; i++)
      await db.staffService.upsert({
        where: { staffId_serviceId: { staffId: `therapist-demo-${i}`, serviceId: service.id } },
        create: { staffId: `therapist-demo-${i}`, serviceId: service.id },
        update: {},
      });
  }
  for (let weekday = 0; weekday < 7; weekday++) {
    await db.businessHours.upsert({
      where: { weekday },
      create: { weekday, opens: 540, closes: 1080, closed: weekday === 0 },
      update: {},
    });
    for (let i = 1; i <= 4; i++)
      await db.staffWorkingHours.upsert({
        where: { staffId_weekday: { staffId: `therapist-demo-${i}`, weekday } },
        create: { staffId: `therapist-demo-${i}`, weekday, opens: 540, closes: 1080 },
        update: {},
      });
  }
  for (let i = 1; i <= 20; i++) {
    const id = `customer-demo-${i}`;
    const email = `pelanggan${i}@shafwah.example`;
    await db.user.upsert({
      where: { id },
      create: {
        id,
        name: `Pelanggan Demo ${i}`,
        email,
        passwordHash,
        customer: {
          create: {
            id,
            name: `Pelanggan Demo ${i}`,
            email,
            phone: `62000000${String(i).padStart(4, "0")}`,
            membership: {
              create: { tierId: i % 5 === 0 ? "gold" : i % 3 === 0 ? "silver" : "regular" },
            },
          },
        },
      },
      update: {},
    });
  }
  const names = [
    "Sampo",
    "Kondisioner",
    "Masker rambut",
    "Serum rambut",
    "Minyak rambut",
    "Pembersih wajah",
    "Pelembap",
    "Tabir surya",
    "Lulur",
    "Losion tubuh",
  ];
  for (let i = 1; i <= names.length; i++) {
    const id = `product-${i}`;
    await db.$transaction(async (tx) => {
      const existingProduct = await tx.product.findUnique({ where: { id } });
      if (existingProduct) return;
      await tx.product.create({
        data: {
          id,
          sku: `DEMO-${String(i).padStart(3, "0")}`,
          name: `${names[i - 1]} (contoh)`,
          cost: 25000 + i * 2500,
          price: 40000 + i * 5000,
          stock: 20,
          threshold: 5,
        },
      });
      await tx.inventoryMovement.create({
        data: {
          productId: id,
          kind: "INITIAL",
          amount: 20,
          reason: "Saldo awal data pengembangan",
        },
      });
    });
  }
  const today = new Date(`${jakartaParts(new Date()).day}T09:00:00+07:00`);
  for (let i = 1; i <= 12; i++) {
    const id = `booking-demo-${i}`;
    let startsAt = new Date(today.getTime() + (i <= 8 ? -i : i - 8) * 86400000);
    if (jakartaParts(startsAt).weekday === 0) startsAt = new Date(startsAt.getTime() + 86400000);
    startsAt = new Date(startsAt.getTime() + (i % 4) * 2 * 3600000);
    const service = await db.service.findUniqueOrThrow({ where: { id: `service-${i}` } });
    const endsAt = new Date(startsAt.getTime() + service.duration * 60000);
    await db.reservation.upsert({
      where: { id },
      create: {
        id,
        requestKey: `seed-booking-${i}`,
        customerId: `customer-demo-${i}`,
        staffId: `therapist-demo-${(i % 4) + 1}`,
        startsAt,
        endsAt,
        blockedUntil: new Date(endsAt.getTime() + 15 * 60000),
        status: i <= 8 ? "COMPLETED" : "CONFIRMED",
        services: {
          create: {
            serviceId: service.id,
            name: service.name,
            unitPrice: service.price,
            duration: service.duration,
            position: 0,
          },
        },
      },
      update: {},
    });
    if (i <= 8)
      await createSale(
        { id: "owner-demo", role: "OWNER" },
        {
          requestKey: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
          reservationId: id,
          items: [{ id: `product-${i}`, kind: "PRODUCT", quantity: 1 }],
          method: "CASH",
          tendered: 1000000,
          verified: false,
          redeemPoints: 0,
        },
      );
  }
  console.log(
    "Seed demo selesai. Login owner@shafwah.example dengan SEED_DEMO_PASSWORD milik Anda.",
  );
}
seed()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : "Seed gagal.");
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
