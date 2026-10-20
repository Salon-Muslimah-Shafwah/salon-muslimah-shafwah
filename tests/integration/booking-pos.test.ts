import "dotenv/config";
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { db } from "../../src/server/db";
import { createReservation, updateReservation } from "../../src/server/services/reservations";
import { createSale, refundSale } from "../../src/server/services/sales";
import { getSale } from "../../src/server/services/sales";
import { updateStaff } from "../../src/server/services/staff";
import { jakartaParts } from "../../src/lib/rules";

after(() => db.$disconnect());

test("concurrent booking, ownership, payment idempotency, stock, points and refund", async (t) => {
  const url = new URL(process.env.DATABASE_URL ?? "postgresql://localhost/missing");
  assert.ok(
    url.pathname.endsWith("_test"),
    "Gunakan database terpisah dengan nama berakhiran _test.",
  );
  const prefix = randomUUID();
  const owner = await db.user.create({
    data: {
      name: "Pemilik Uji",
      email: `${prefix}@example.com`,
      passwordHash: "test-only",
      role: "OWNER",
    },
  });
  const therapist = await db.user.create({
    data: {
      name: "Terapis Uji",
      email: `therapist-${prefix}@example.com`,
      passwordHash: "test-only",
      role: "THERAPIST",
      staff: { create: {} },
    },
    include: { staff: true },
  });
  assert.ok(therapist.staff);
  const category = await db.serviceCategory.create({ data: { name: prefix } });
  const service = await db.service.create({
    data: {
      categoryId: category.id,
      name: "Layanan Uji",
      description: "Pengujian integrasi",
      price: 100000,
      duration: 60,
      staff: { create: { staffId: therapist.staff.id } },
    },
  });
  const product = await db.product.create({
    data: { sku: prefix, name: "Produk Uji", cost: 25000, price: 50000, stock: 10 },
  });
  const tier = await db.membershipTier.create({ data: { name: prefix, discountBps: 1000 } });
  const customers = await Promise.all(
    [1, 2].map((i) =>
      db.user.create({
        data: {
          name: `Pelanggan Uji ${i}`,
          email: `${i}-${prefix}@example.com`,
          passwordHash: "test-only",
          customer: {
            create: {
              name: `Pelanggan Uji ${i}`,
              phone: `${prefix}-${i}`,
              membership: { create: { tierId: tier.id } },
            },
          },
        },
        include: { customer: true },
      }),
    ),
  );
  await db.businessSettings.upsert({ where: { id: 1 }, create: { id: 1 }, update: {} });
  const startsAt = new Date(
    `${jakartaParts(new Date(Date.now() + 2 * 86400000)).day}T10:00:00+07:00`,
  );
  const weekday = jakartaParts(startsAt).weekday;
  await db.businessHours.upsert({
    where: { weekday },
    create: { weekday, opens: 540, closes: 1080 },
    update: { closed: false },
  });
  await db.staffWorkingHours.create({
    data: { staffId: therapist.staff.id, weekday, opens: 540, closes: 1080 },
  });
  const actors = customers.map((c) => ({ id: c.id, role: "CUSTOMER", customerId: c.customer!.id }));
  const input = {
    serviceIds: [service.id],
    staffId: therapist.staff.id,
    startsAt: startsAt.toISOString(),
  };
  const results = await Promise.allSettled(
    actors.map((actor) => createReservation(actor, { ...input, requestKey: randomUUID() })),
  );
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  const winner = results.findIndex((r) => r.status === "fulfilled");
  const result = results[winner];
  assert.equal(result.status, "fulfilled");
  if (result.status !== "fulfilled") return;
  const booking = result.value;
  const ownerActor = { id: owner.id, role: "OWNER" };
  await assert.rejects(
    () =>
      updateStaff(ownerActor, therapist.staff!.id, { active: false, serviceIds: [], hours: [] }),
    { status: 409 },
  );
  const timeOffStart = new Date(startsAt.getTime() + 4 * 3600000);
  await db.staffTimeOff.create({
    data: {
      staffId: therapist.staff.id,
      startsAt: timeOffStart,
      endsAt: new Date(timeOffStart.getTime() + 2 * 3600000),
    },
  });
  await assert.rejects(() =>
    createReservation(actors[winner], {
      ...input,
      startsAt: timeOffStart.toISOString(),
      requestKey: randomUUID(),
    }),
  );
  await assert.rejects(() => updateReservation(actors[1 - winner], booking.id, "CANCELLED"), {
    status: 403,
  });
  await assert.rejects(() =>
    createReservation(actors[winner], {
      ...input,
      requestKey: randomUUID(),
      startsAt: `${jakartaParts(startsAt).day}T08:00:00+07:00`,
    }),
  );
  t.mock.timers.enable({ apis: ["Date"], now: startsAt.getTime() + 60 * 60000 });
  await updateReservation(ownerActor, booking.id, "IN_PROGRESS");
  await updateReservation(ownerActor, booking.id, "COMPLETED");
  const saleInput = {
    requestKey: randomUUID(),
    reservationId: booking.id,
    items: [{ id: product.id, kind: "PRODUCT" as const, quantity: 2 }],
    method: "CASH" as const,
    tendered: 200000,
    verified: false,
    redeemPoints: 0,
  };
  const [sale, duplicate] = await Promise.all([
    createSale(ownerActor, saleInput),
    createSale(ownerActor, saleInput),
  ]);
  assert.equal(sale.id, duplicate.id);
  assert.equal(sale.total, 180000);
  assert.equal(sale.earnedPoints, 18);
  assert.equal((await db.product.findUniqueOrThrow({ where: { id: product.id } })).stock, 8);
  await assert.rejects(() => getSale(actors[1 - winner], sale.id), { status: 403 });
  await assert.rejects(() => refundSale(actors[winner], sale.id, "Pengujian akses"), {
    status: 403,
  });
  const redemption = await createSale(ownerActor, {
    requestKey: randomUUID(),
    customerId: booking.customerId,
    items: [{ id: product.id, kind: "PRODUCT", quantity: 1 }],
    method: "CASH",
    tendered: 50000,
    verified: false,
    redeemPoints: 10,
  });
  assert.notEqual(redemption.invoice, sale.invoice);
  assert.equal(redemption.total, 44000);
  assert.equal(redemption.earnedPoints, 4);
  await assert.rejects(() => refundSale(ownerActor, sale.id, "Poin sudah digunakan"), {
    status: 409,
  });
  await refundSale(ownerActor, redemption.id, "Pembalikan penukaran poin");
  await refundSale(ownerActor, sale.id, "Pengembalian untuk pengujian");
  await refundSale(ownerActor, sale.id, "Pengembalian untuk pengujian");
  assert.equal((await db.product.findUniqueOrThrow({ where: { id: product.id } })).stock, 10);
  const balance = await db.loyaltyPointTransaction.aggregate({
    where: { customerId: booking.customerId },
    _sum: { amount: true },
  });
  assert.equal(balance._sum.amount, 0);
  assert.equal(await db.payment.count({ where: { saleId: sale.id, kind: "REFUND" } }), 1);
  t.mock.timers.reset();
});
