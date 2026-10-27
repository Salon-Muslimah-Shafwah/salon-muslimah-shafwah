import "dotenv/config";
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { randomInt, randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import type { ReservationStatus } from "@prisma/client";
import { createApp } from "../../src/app.js";
import { db } from "../../src/db.js";
import { hashPassword } from "../../src/lib/password.js";
import { jakartaParts } from "../../src/lib/rules.js";

after(() => db.$disconnect());

test("member CRUD, birthday filters, complete treatment history and archival work through Express", async (t) => {
  assert.ok(
    new URL(process.env.DATABASE_URL ?? "postgresql://localhost/missing").pathname.endsWith(
      "_test",
    ),
    "Gunakan database berakhiran _test.",
  );
  const prefix = randomUUID();
  const password = "password-pengujian-member";
  const passwordHash = await hashPassword(password);
  const phone = () => `62${randomInt(1_000_000_000, 9_999_999_999)}`;
  const [owner, cashier, therapist, self, other] = await Promise.all([
    db.user.create({
      data: { name: "Owner", email: `owner-${prefix}@example.com`, passwordHash, role: "OWNER" },
    }),
    db.user.create({
      data: {
        name: "Cashier",
        email: `cashier-${prefix}@example.com`,
        passwordHash,
        role: "CASHIER",
      },
    }),
    db.user.create({
      data: {
        name: "Therapist",
        email: `therapist-${prefix}@example.com`,
        passwordHash,
        role: "THERAPIST",
        staff: { create: {} },
      },
      include: { staff: true },
    }),
    db.user.create({
      data: {
        name: `Self ${prefix}`,
        email: `self-${prefix}@example.com`,
        passwordHash,
        customer: {
          create: { name: `Self ${prefix}`, phone: phone(), notes: "internal-note-do-not-expose" },
        },
      },
      include: { customer: true },
    }),
    db.user.create({
      data: {
        name: `Other ${prefix}`,
        email: `other-${prefix}@example.com`,
        passwordHash,
        customer: { create: { name: `Other ${prefix}`, phone: phone() } },
      },
      include: { customer: true },
    }),
  ]);
  assert.ok(self.customer && other.customer && therapist.staff);
  await db.membershipTier.upsert({
    where: { name: "REGULAR" },
    create: { name: "REGULAR", discountBps: 0 },
    update: {},
  });
  const tier = await db.membershipTier.create({ data: { name: `Tier ${prefix}`, discountBps: 0 } });
  await db.businessSettings.upsert({ where: { id: 1 }, create: { id: 1 }, update: {} });
  const category = await db.serviceCategory.create({ data: { name: prefix } });
  const service = await db.service.create({
    data: {
      categoryId: category.id,
      name: "Treatment baru",
      description: "Treatment untuk pengujian",
      price: 100000,
      duration: 60,
    },
  });
  const product = await db.product.create({
    data: { name: "Produk", sku: prefix, cost: 100, price: 1000, stock: 5 },
  });

  const origin = "http://localhost:5173";
  const server = createApp(origin).listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
  let ownerCookie = "";
  const api = (method: string, path: string, body?: unknown, cookie = ownerCookie) =>
    fetch(`${base}${path}`, {
      method,
      headers: { origin, "content-type": "application/json", cookie },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  const signIn = async (email: string) => {
    const response = await api("POST", "/auth/login", { email, password }, "");
    assert.equal(response.status, 200, await response.text());
    return response.headers.get("set-cookie")!.split(";")[0];
  };
  const snapshot = {
    serviceId: service.id,
    name: "Snapshot treatment lama",
    unitPrice: 100000,
    duration: 60,
    position: 0,
  };
  const booking = (customerId: string, startsAt: string, status: ReservationStatus) =>
    db.reservation.create({
      data: {
        requestKey: randomUUID(),
        customerId,
        staffId: therapist.staff!.id,
        startsAt: new Date(startsAt),
        endsAt: new Date(new Date(startsAt).getTime() + 3600000),
        blockedUntil: new Date(new Date(startsAt).getTime() + 4500000),
        status,
        services: { create: snapshot },
      },
    });
  const paidTreatment = (createdAt: string, customerId: string, reservationId?: string) =>
    db.sale.create({
      data: {
        invoice: `TEST-${randomUUID()}`,
        requestKey: randomUUID(),
        createdBy: owner.id,
        customerId,
        reservationId,
        subtotal: 100000,
        discount: 0,
        tax: 0,
        total: 100000,
        discountBps: 0,
        pointValue: 100,
        createdAt: new Date(createdAt),
        items: {
          create: {
            serviceId: service.id,
            name: snapshot.name,
            unitPrice: 100000,
            quantity: 1,
            discount: 0,
            tax: 0,
            total: 100000,
          },
        },
        payments: { create: { method: "CASH", kind: "PAYMENT", amount: 100000, tendered: 100000 } },
      },
    });
  try {
    ownerCookie = await signIn(owner.email);
    const cashierCookie = await signIn(cashier.email);
    const therapistCookie = await signIn(therapist.email);
    let selfCookie = await signIn(self.email);

    await t.test(
      "registration and self-service preserve date-only birth dates and reject invalid edits",
      async () => {
        const response = await api("POST", "/register", {
          name: `Signup ${prefix}`,
          email: `signup-${prefix}@example.com`,
          phone: phone(),
          password,
          dateOfBirth: "2000-02-29",
        });
        assert.equal(response.status, 200);
        const signup = await db.customerProfile.findFirstOrThrow({
          where: { email: `signup-${prefix}@example.com` },
        });
        assert.equal(signup.dateOfBirth?.toISOString(), "2000-02-29T00:00:00.000Z");
        const profile = { name: self.name, phone: self.customer!.phone, dateOfBirth: "2000-02-29" };
        assert.equal((await api("PATCH", "/me", profile, selfCookie)).status, 200);
        assert.equal(
          (await (await api("GET", "/me", undefined, selfCookie)).json()).customer.dateOfBirth,
          profile.dateOfBirth,
        );
        assert.equal(
          (await api("PATCH", "/me", { ...profile, dateOfBirth: "9999-12-31" }, selfCookie)).status,
          422,
        );
        assert.equal(
          (await api("PATCH", "/me", { ...profile, dateOfBirth: "2023-02-29" }, selfCookie)).status,
          422,
        );
        await assert.rejects(() =>
          db.customerProfile.update({
            where: { id: self.customer!.id },
            data: { dateOfBirth: new Date("9999-12-31T00:00:00Z") },
          }),
        );
        assert.equal(
          (await api("PATCH", "/me", { name: profile.name, phone: profile.phone }, selfCookie))
            .status,
          200,
        );
        assert.equal(
          (await (await api("GET", "/me", undefined, selfCookie)).json()).customer.dateOfBirth,
          profile.dateOfBirth,
        );
        assert.equal(
          (await api("PATCH", "/me", { ...profile, dateOfBirth: null }, selfCookie)).status,
          200,
        );
        assert.equal(
          (await (await api("GET", "/me", undefined, selfCookie)).json()).customer.dateOfBirth,
          null,
        );
      },
    );

    await t.test(
      "operations can manage members and filter birthdays, tiers and stable pages",
      async () => {
        const members = [];
        for (const [suffix, dateOfBirth] of [
          ["Leap A", "2000-02-29"],
          ["Leap B", "1996-02-29"],
          ["January", "2001-01-01"],
          ["Unknown", null],
        ]) {
          const response = await api(
            "POST",
            "/customers",
            {
              name: `Member ${prefix} ${suffix}`,
              phone: phone(),
              dateOfBirth,
              notes: "Catatan operasional",
            },
            cashierCookie,
          );
          assert.equal(response.status, 200);
          members.push(await response.json());
        }
        const query = `/customers?q=${encodeURIComponent(`Member ${prefix}`)}&birthdayMonth=2&birthdayDay=29&limit=1`;
        const first = await (await api("GET", `${query}&page=1`)).json();
        const second = await (await api("GET", `${query}&page=2`)).json();
        assert.equal(first.total, 2);
        assert.equal(first.data.length, 1);
        assert.notEqual(first.data[0].id, second.data[0].id);
        assert.equal(first.data[0].dateOfBirth.endsWith("02-29"), true);
        assert.equal((await api("GET", "/customers?birthdayMonth=2&birthdayDay=30")).status, 422);
        assert.equal((await api("GET", "/customers?birthdayDay=29")).status, 422);
        assert.equal(
          (await api("PATCH", `/membership/${members[0].id}`, { tierId: tier.id, expiresAt: null }))
            .status,
          200,
        );
        const byTier = await (await api("GET", `/customers?tierId=${tier.id}`)).json();
        assert.equal(byTier.total, 1);
        assert.equal(byTier.data[0].id, members[0].id);
        const changed = await api("PATCH", `/customers/${members[0].id}`, {
          name: "Nama diperbarui",
          phone: members[0].phone,
          dateOfBirth: "2004-02-29",
        });
        assert.equal(changed.status, 200);
        const detail = await (await api("GET", `/customers/${members[0].id}`)).json();
        assert.equal(detail.dateOfBirth, "2004-02-29");
        assert.equal(detail.membership.tier.id, tier.id);
        assert.equal(detail.balance, 0);
        assert.equal((await api("GET", "/customers", undefined, selfCookie)).status, 403);
        assert.equal(
          (await api("GET", `/customers/${self.customer!.id}`, undefined, selfCookie)).status,
          403,
        );
        assert.equal((await api("GET", "/customers", undefined, therapistCookie)).status, 403);
        assert.equal((await api("GET", "/customers/not-found")).status, 404);
      },
    );

    const completed = await booking(self.customer.id, "2026-03-01T09:00:00+07:00", "COMPLETED");
    await paidTreatment("2026-03-01T03:00:00Z", self.customer.id, completed.id);
    const beforeMidnight = await paidTreatment("2026-02-28T16:59:59Z", self.customer.id);
    const atMidnight = await paidTreatment("2026-02-28T17:00:00Z", self.customer.id);
    await paidTreatment("2026-02-28T17:00:00Z", other.customer.id);
    await booking(self.customer.id, "2026-03-02T09:00:00+07:00", "CANCELLED");
    const productInput = {
      requestKey: randomUUID(),
      customerId: self.customer.id,
      items: [{ id: product.id, kind: "PRODUCT", quantity: 1 }],
      method: "CASH",
      tendered: 200000,
    };
    const productSale = await api("POST", "/sales", productInput);
    assert.equal(productSale.status, 200);
    const productSaleId = (await productSale.json()).id;

    await t.test(
      "history includes booking and walk-in snapshots once, protects ownership and handles WIB boundaries",
      async () => {
        assert.equal(
          (await api("POST", `/refund/${atMidnight.id}`, { reason: "Pengujian riwayat refund" }))
            .status,
          200,
        );
        const response = await api(
          "GET",
          `/customers/${self.customer!.id}/treatments`,
          undefined,
          selfCookie,
        );
        assert.equal(response.status, 200);
        const history = await response.json();
        assert.equal(history.total, 3);
        assert.deepEqual(
          new Set(history.data.map((row: { id: string }) => row.id)),
          new Set([completed.id, beforeMidnight.id, atMidnight.id]),
        );
        assert.equal(
          history.data.find((row: { id: string }) => row.id === atMidnight.id).sale.status,
          "REFUNDED",
        );
        assert.equal(
          history.data.find((row: { id: string }) => row.id === completed.id).staffName,
          therapist.name,
        );
        assert.ok(
          history.data.every(
            (row: { services: { name: string }[] }) => row.services[0].name === snapshot.name,
          ),
        );
        assert.doesNotMatch(
          JSON.stringify(history),
          /internal-note-do-not-expose|passwordHash|password-pengujian/,
        );
        const day = await (
          await api(
            "GET",
            `/customers/${self.customer!.id}/treatments?from=2026-03-01&to=2026-03-01`,
          )
        ).json();
        assert.equal(day.total, 2);
        assert.ok(!day.data.some((row: { id: string }) => row.id === beforeMidnight.id));
        const page = await (
          await api("GET", `/customers/${self.customer!.id}/treatments?limit=1&page=4`)
        ).json();
        assert.equal(page.total, 3);
        assert.deepEqual(page.data, []);
        assert.equal(
          (
            await api(
              "GET",
              `/customers/${self.customer!.id}/treatments?from=2026-03-02&to=2026-03-01`,
            )
          ).status,
          422,
        );
        assert.equal(
          (await api("GET", `/customers/${other.customer!.id}/treatments`, undefined, selfCookie))
            .status,
          403,
        );
        assert.equal(
          (
            await api(
              "GET",
              `/customers/${self.customer!.id}/treatments`,
              undefined,
              therapistCookie,
            )
          ).status,
          403,
        );
        assert.equal((await api("GET", "/customers/not-found/treatments")).status, 404);
      },
    );

    await t.test("archive blocks unresolved bookings and unpaid completed treatments", async () => {
      const future = `${jakartaParts(new Date(Date.now() + 2 * 86400000)).day}T10:00:00+07:00`;
      const pending = await booking(other.customer!.id, future, "CONFIRMED");
      assert.equal((await api("DELETE", `/customers/${other.customer!.id}`, {})).status, 409);
      assert.equal(
        (await db.customerProfile.findUniqueOrThrow({ where: { id: other.customer!.id } })).active,
        true,
      );
      assert.equal(
        (await api("PATCH", `/reservations/${pending.id}`, { status: "CANCELLED" })).status,
        200,
      );
      const unpaid = await booking(other.customer!.id, "2026-03-03T09:00:00+07:00", "COMPLETED");
      assert.equal((await api("DELETE", `/customers/${other.customer!.id}`, {})).status, 409);
      assert.equal(
        (
          await api("POST", "/sales", {
            requestKey: randomUUID(),
            reservationId: unpaid.id,
            items: [],
            method: "CASH",
            tendered: 200000,
          })
        ).status,
        200,
      );
      assert.equal((await api("DELETE", `/customers/${other.customer!.id}`, {})).status, 200);
    });

    await t.test(
      "archival revokes sessions and prevents new business while preserving history, refunds and retry idempotency",
      async () => {
        assert.equal(
          (await api("DELETE", `/customers/${self.customer!.id}`, {}, cashierCookie)).status,
          403,
        );
        assert.equal(
          (await api("PATCH", `/customers/${self.customer!.id}/status`, { active: "false" }))
            .status,
          422,
        );
        assert.equal((await api("DELETE", `/customers/${self.customer!.id}`, {})).status, 200);
        assert.equal((await db.user.findUniqueOrThrow({ where: { id: self.id } })).active, false);
        assert.equal(await db.authSession.count({ where: { userId: self.id } }), 0);
        assert.equal((await api("GET", "/me", undefined, selfCookie)).status, 401);
        assert.equal(
          (await api("POST", "/auth/login", { email: self.email, password }, "")).status,
          401,
        );
        assert.equal(
          (await api("POST", "/sales", { ...productInput, requestKey: randomUUID() })).status,
          409,
        );
        assert.equal((await api("POST", "/sales", productInput)).status, 200);
        assert.equal(
          (
            await api("POST", "/reservations", {
              requestKey: randomUUID(),
              customerId: self.customer!.id,
              serviceIds: [service.id],
              startsAt: `${jakartaParts(new Date(Date.now() + 3 * 86400000)).day}T10:00:00+07:00`,
            })
          ).status,
          409,
        );
        assert.equal(
          (
            await api("PATCH", `/membership/${self.customer!.id}`, {
              tierId: tier.id,
              expiresAt: null,
            })
          ).status,
          409,
        );
        const archived = await (await api("GET", `/customers?active=false&q=${prefix}`)).json();
        assert.ok(archived.data.some((row: { id: string }) => row.id === self.customer!.id));
        assert.equal(
          (await (await api("GET", `/customers/${self.customer!.id}/treatments`)).json()).total,
          3,
        );
        assert.equal(
          (
            await api("POST", `/refund/${productSaleId}`, {
              reason: "Refund setelah pelanggan diarsipkan",
            })
          ).status,
          200,
        );
        assert.equal(
          (await api("PATCH", `/customers/${self.customer!.id}/status`, { active: true })).status,
          200,
        );
        assert.equal((await api("GET", "/me", undefined, selfCookie)).status, 401);
        selfCookie = await signIn(self.email);
        assert.equal((await api("GET", "/me", undefined, selfCookie)).status, 200);
        const audit = await db.auditLog.findMany({ where: { entityId: self.customer!.id } });
        assert.ok(audit.some((row) => row.action === "CUSTOMER_ARCHIVED"));
        assert.ok(audit.some((row) => row.action === "CUSTOMER_RESTORED"));
        assert.ok(await db.sale.findUnique({ where: { id: productSaleId } }));
      },
    );
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
