import { after, test } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { createApp } from "../../src/app.js";
import { db } from "../../src/db.js";
import { addDays, jakartaParts, wallTime } from "../../src/lib/rules.js";
import { hashPassword } from "../../src/lib/password.js";
import { rateLimit } from "../../src/rate-limit.js";

assert.ok(
  new URL(process.env.DATABASE_URL ?? "postgresql://localhost/missing").pathname.endsWith("_test"),
  "Gunakan database terpisah dengan nama berakhiran _test.",
);
const origin = "http://localhost:5173";
const server = createApp(origin).listen(0, "127.0.0.1");
await once(server, "listening");
const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
after(async () => {
  server.closeAllConnections();
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

test("kasus tepi dari audit Desember", async (t) => {
  await db.admin.upsert({
    where: { id: 1n },
    create: {
      id: 1n,
      name: "Admin Uji",
      username: "admin-test",
      password: await hashPassword("password-admin-integration"),
    },
    update: {},
  });
  const token = randomBytes(32).toString("base64url");
  await db.posSession.create({
    data: {
      tokenHash: createHash("sha256").update(token).digest("hex"),
      adminId: 1n,
      expiresAt: new Date(Date.now() + 3_600_000),
    },
  });
  async function call(path: string, method = "GET", body?: unknown) {
    const response = await fetch(base + path, {
      method,
      headers: {
        origin,
        "content-type": "application/json",
        cookie: `shafwah.pos-session=${token}`,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    return { status: response.status, body: await response.json() };
  }
  const prefix = randomUUID();
  const staff = (await call("/staff", "POST", { name: `Tepi ${prefix}`, active: true })).body;
  const customer = (
    await call("/customers", "POST", { name: `Tepi ${prefix}`, address: "-", phoneNumber: prefix })
  ).body;
  const menu = (
    await call("/services", "POST", {
      title: `Tepi ${prefix}`,
      active: true,
      priceType: "Fixed",
      prices: [50000],
    })
  ).body;

  await t.test("karakter yang ditolak PostgreSQL dibuang, bukan galat 500", async () => {
    const saved = await call("/customers", "POST", {
      name: `Nul\u0000 dan \ud800 ${prefix}`,
      address: "-",
      phoneNumber: `n-${prefix}`,
    });
    assert.equal(saved.status, 200);
    assert.equal(saved.body.name, `Nul dan � ${prefix}`);
    assert.equal((await call("/customers?q=%00")).status, 200);
  });

  await t.test("pencarian memperlakukan % dan _ sebagai huruf biasa", async () => {
    const before = (await call("/customers")).body.total;
    assert.ok(before > 0);
    assert.equal((await call(`/customers?q=%25${prefix}`)).body.total, 0);
    await call("/customers", "POST", {
      name: `Diskon 50%_${prefix}`,
      address: "-",
      phoneNumber: `p-${prefix}`,
    });
    assert.equal((await call(`/customers?q=50%25_${prefix}`)).body.total, 1);
  });

  await t.test("tanggal di luar 1900–2100 ditolak dengan pesan yang jelas", async () => {
    for (const path of [
      "/reports?from=0001-01-01&to=9999-12-31",
      "/cash-closings?date=0001-01-01",
      "/customers/segments?to=0001-01-01",
      "/payroll/preview?month=0000-01",
    ]) {
      const response = await call(path);
      assert.equal(response.status, 422, path);
    }
  });

  await t.test(
    "bayar ulang dengan isi berbeda menunjuk transaksi yang sudah tersimpan",
    async () => {
      const sale = {
        requestKey: randomUUID(),
        customerId: customer.id,
        employeeId: staff.id,
        paymentMethod: "CASH",
        verified: false,
        items: [
          { treatmentType: "SINGLE", treatmentId: menu.id, employeeId: staff.id, price: 50000 },
        ],
      };
      const first = await call("/sales", "POST", sale);
      assert.equal(first.status, 200);
      const again = await call("/sales", "POST", {
        ...sale,
        paymentMethod: "QRIS",
        verified: true,
      });
      assert.equal(again.status, 409);
      assert.equal(again.body.saleId, first.body.id);
      assert.match(again.body.message, /sudah tersimpan/);
    },
  );

  await t.test("pengaturan gaji per staf tidak dobel walau disimpan bersamaan", async () => {
    const setting = {
      staffId: staff.id,
      baseSalary: 1_000_000,
      dailySalary: 0,
      fridayBonusAmount: 0,
      fridayBonusEnabled: false,
      targetBonusAmount: 0,
      targetRevenue: 0,
      quarterlyRewardAmount: 0,
    };
    const results = await Promise.all(
      [1, 2, 3].map(() => call("/payroll/settings", "POST", setting)),
    );
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 409, 409]);
    assert.equal(await db.staffPayrollSetting.count({ where: { staffId: BigInt(staff.id) } }), 1);
  });

  await t.test("wawasan berhenti di kemarin karena hari ini belum lengkap", async () => {
    const today = jakartaParts(new Date()).day;
    assert.equal(wallTime().toISOString().slice(0, 10), today);
    const yesterday = addDays(today, -1);
    assert.equal((await call("/reports/insights")).body.to, yesterday);
    assert.equal((await call(`/reports/insights?to=${today}`)).body.to, yesterday);
    const past = addDays(today, -10);
    assert.equal((await call(`/reports/insights?to=${past}`)).body.to, past);
  });

  await t.test("hitungan batas percobaan yang lama ikut dibersihkan", async () => {
    const old = `usang-${prefix}`;
    await db.rateLimit.create({
      data: { key: old, count: 3, expiresAt: new Date(Date.now() - 2 * 86_400_000) },
    });
    await rateLimit(`baru-${prefix}`, 5);
    assert.equal(await db.rateLimit.count({ where: { key: old } }), 0);
  });
  await db.posSession.deleteMany({
    where: { tokenHash: createHash("sha256").update(token).digest("hex") },
  });
});
