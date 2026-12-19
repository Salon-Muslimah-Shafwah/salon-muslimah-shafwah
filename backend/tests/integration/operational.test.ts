import { after, test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { randomUUID } from "node:crypto";
import { createApp } from "../../src/app.js";
import { db } from "../../src/db.js";
import { hashPassword } from "../../src/lib/password.js";
import { addDays } from "../../src/lib/rules.js";
import { periodEnd } from "../../src/lib/membership-rules.js";

const url = new URL(process.env.DATABASE_URL ?? "postgresql://localhost/missing");
assert.ok(
  url.pathname.endsWith("_test"),
  "Gunakan database terpisah dengan nama berakhiran _test.",
);
const origin = "http://localhost:5173";
const server = createApp(origin).listen(0, "127.0.0.1");
await once(server, "listening");
const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
let cookie = "";
after(async () => {
  server.closeAllConnections();
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await db.$disconnect();
});
async function request(path: string, method = "GET", body?: unknown, session = cookie) {
  return fetch(base + path, {
    method,
    headers: { origin, "content-type": "application/json", cookie: session },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}
async function saved(path: string, body: unknown, method = "POST") {
  const response = await request(path, method, body);
  const data = await response.json();
  assert.equal(response.status, 200, `${method} ${path}: ${JSON.stringify(data)}`);
  return data;
}

test("API operasional menggunakan tabel PDF dan akun admin", async (t) => {
  await db.rateLimit.deleteMany();
  const prefix = randomUUID();
  const password = "password-admin-integration";
  await db.admin.upsert({
    where: { id: 1n },
    create: {
      id: 1n,
      name: "Admin Uji",
      username: "admin-test",
      password: await hashPassword(password),
      isOwner: true,
    },
    update: {
      name: "Admin Uji",
      username: "admin-test",
      password: await hashPassword(password),
      isOwner: true,
      active: true,
    },
  });
  await t.test("login memakai bcrypt/username dan username akun unik", async () => {
    await assert.rejects(() =>
      db.admin.create({ data: { name: "Kembar", username: "admin-test", password: "test" } }),
    );
    assert.equal(
      (await request("/auth/login", "POST", { username: "admin-test", password: "salah" })).status,
      401,
    );
    const login = await request("/auth/login", "POST", { username: "admin-test", password });
    assert.equal(login.status, 200);
    cookie = login.headers.get("set-cookie")!.split(";")[0];
    assert.match(login.headers.get("set-cookie")!, /HttpOnly/);
    assert.match(login.headers.get("set-cookie")!, /SameSite=Lax/);
    assert.doesNotMatch(await login.text(), /password|\$2[aby]\$/);
    assert.equal(
      (await request("/me", "GET", undefined, "shafwah.session=old-session")).status,
      401,
    );
    for (const path of [
      "/register",
      "/employees",
      "/reservations",
      "/products",
      "/membership/1",
      "/refund/1",
    ])
      assert.equal((await request(path)).status, 404, path);
    assert.doesNotMatch(await (await request("/me")).text(), /password|\$2[aby]\$/);
  });
  await t.test("Owner mengelola akun lain; akun lain tidak bisa mengelola akun", async () => {
    const username = `asesor-${prefix.slice(0, 8)}`;
    const secret = "password-asesor-uji";
    const created = await request("/admins", "POST", {
      name: "Asesor",
      username,
      password: secret,
    });
    const account = await created.json();
    assert.equal(created.status, 200, JSON.stringify(account));
    assert.equal(account.isOwner, false);
    assert.equal(account.active, true);
    assert.doesNotMatch(JSON.stringify(account), /password|\$2[aby]\$/);
    assert.equal(
      (await request("/admins", "POST", { name: "Lagi", username, password: secret })).status,
      409,
    );
    const list = await (await request("/admins")).json();
    assert.ok(list.some((a: { username: string }) => a.username === username));
    assert.equal((await request("/admins/1", "PATCH", { active: false })).status, 422);

    // Login dari "perangkat lain" (tanpa cookie Owner): login mencabut sesi lama di browser yang sama.
    const login = await request("/auth/login", "POST", { username, password: secret }, "");
    assert.equal(login.status, 200);
    const other = login.headers.get("set-cookie")!.split(";")[0];
    assert.equal((await login.json()).isOwner, false);
    const me = await request("/me", "GET", undefined, other);
    assert.equal(me.status, 200);
    assert.equal((await me.json()).isOwner, false);
    assert.equal((await request("/catalog", "GET", undefined, other)).status, 200);
    assert.equal((await request("/admins", "GET", undefined, other)).status, 403);
    assert.equal(
      (await request(`/admins/${account.id}`, "PATCH", { active: true }, other)).status,
      403,
    );

    const off = await request(`/admins/${account.id}`, "PATCH", { active: false });
    assert.equal(off.status, 200);
    assert.equal((await request("/me", "GET", undefined, other)).status, 401);
    assert.equal(
      (await request("/auth/login", "POST", { username, password: secret }, "")).status,
      401,
    );
    await db.rateLimit.deleteMany();
  });
  await t.test(
    "batas login dihitung per IP, jadi orang lain tidak bisa mengunci kasir",
    async () => {
      const before = process.env.TRUST_PROXY;
      process.env.TRUST_PROXY = "1";
      const proxied = createApp(origin).listen(0, "127.0.0.1");
      if (before === undefined) delete process.env.TRUST_PROXY;
      else process.env.TRUST_PROXY = before;
      await once(proxied, "listening");
      const loginFrom = (ip: string, secret: string) =>
        fetch(`http://127.0.0.1:${(proxied.address() as AddressInfo).port}/api/v1/auth/login`, {
          method: "POST",
          headers: { origin, "content-type": "application/json", "x-forwarded-for": ip },
          body: JSON.stringify({ username: "admin-test", password: secret }),
        });
      try {
        for (let i = 0; i < 10; i++)
          assert.equal((await loginFrom("203.0.113.10", "salah")).status, 401);
        assert.equal((await loginFrom("203.0.113.10", password)).status, 429);
        assert.equal((await loginFrom("203.0.113.20", password)).status, 200);
      } finally {
        proxied.closeAllConnections();
        await new Promise<void>((resolve) => proxied.close(() => resolve()));
      }
    },
  );
  await t.test("daftar treatment memuat tarif komisi, jadi wajib login", async () => {
    assert.equal((await request("/services", "GET", undefined, "")).status, 401);
    assert.equal((await request("/services")).status, 200);
  });
  const staff = await saved("/staff", { name: `Staf ${prefix}`, active: true });
  const staff2 = await saved("/staff", { name: `Staf kedua ${prefix}`, active: true });
  const customer = await saved("/customers", {
    name: `Member ${prefix}`,
    address: "Bogor",
    phoneNumber: prefix,
    birthDate: "2000-02-29",
  });
  const customer2 = await saved("/customers", {
    name: `Member 2 ${prefix}`,
    address: "Bogor",
    phoneNumber: `2-${prefix}`,
  });
  const category = await saved("/categories", { title: prefix });
  const treatmentInput = {
    title: `Treatment ${prefix}`,
    active: true,
    categoryId: category.id,
    priceType: "Fixed",
    prices: [50000.25],
  };
  const treatment = await saved("/services", treatmentInput);
  const secondTreatment = await saved("/services", {
    ...treatmentInput,
    title: "Option",
    priceType: "Option",
    prices: [20000, 40000],
  });
  const pack = await saved("/packages", {
    title: "Paket Uji",
    active: true,
    price: 60000,
    treatmentIds: [treatment.id, secondTreatment.id],
  });
  const saleInput = {
    requestKey: randomUUID(),
    customerId: customer.id,
    employeeId: staff.id,
    paymentMethod: "CASH",
    items: [
      { treatmentType: "SINGLE", treatmentId: treatment.id, employeeId: staff2.id },
      { treatmentType: "PACKAGE", treatmentPackageId: pack.id, employeeId: staff.id },
    ],
  };
  let saleId: string;
  await t.test("transaksi, item, kunjungan, WIB dan retry bersamaan konsisten", async () => {
    const [first, retry] = await Promise.all([
      saved("/sales", saleInput),
      saved("/sales", saleInput),
    ]);
    saleId = first.id;
    assert.equal(first.id, retry.id);
    assert.equal(first.actualPrice, 110000.25);
    assert.equal(first.items.length, 2);
    assert.equal(first.items[0].employeeId, staff2.id);
    assert.match(first.date, /\+07:00$/);
    assert.equal(first.customerId, customer.id);
    assert.equal(typeof first.id, "string");
    assert.equal(
      (await db.customer.findUniqueOrThrow({ where: { id: BigInt(customer.id) } })).totalVisitCount,
      1,
    );
    assert.equal((await request("/sales", "POST", { ...saleInput, notes: "berbeda" })).status, 409);
    const bad = {
      ...saleInput,
      requestKey: randomUUID(),
      items: [{ ...saleInput.items[0], price: 1 }],
    };
    assert.equal((await request("/sales", "POST", bad)).status, 422);
    assert.equal(
      (await db.customer.findUniqueOrThrow({ where: { id: BigInt(customer.id) } })).totalVisitCount,
      1,
    );
    assert.equal(
      (
        await request("/sales", "POST", {
          ...saleInput,
          requestKey: randomUUID(),
          paymentMethod: "QRIS",
        })
      ).status,
      422,
    );
    await assert.rejects(() =>
      db.customerTransaction.update({ where: { id: BigInt(first.id) }, data: { actualPrice: 1 } }),
    );
    await assert.rejects(() =>
      db.customerTransactionItem.delete({ where: { id: BigInt(first.items[0].id) } }),
    );
  });
  await t.test(
    "snapshot voucher tetap berlaku saat template diubah; satu voucher hanya terpakai sekali",
    async () => {
      const templateInput = {
        name: "Promo Uji",
        active: true,
        discountType: "PERCENTAGE",
        discountValue: 10,
        minimumTransaction: 0,
        validityDays: 30,
        appliesToAll: false,
        treatmentIds: [secondTreatment.id],
        packageIds: [],
      };
      const template = await saved("/voucher-templates", templateInput);
      const voucher = await saved("/vouchers", {
        customerId: customer.id,
        templateId: template.id,
      });
      await saved(
        `/voucher-templates/${template.id}`,
        { ...templateInput, active: false, discountValue: 90 },
        "PATCH",
      );
      const withVoucher = {
        ...saleInput,
        requestKey: randomUUID(),
        voucherId: voucher.id,
        items: [
          {
            treatmentType: "SINGLE",
            treatmentId: secondTreatment.id,
            employeeId: staff.id,
            price: 40000,
          },
          { treatmentType: "PACKAGE", treatmentPackageId: pack.id, employeeId: staff.id },
        ],
      };
      assert.equal(
        (await request("/sales", "POST", { ...withVoucher, customerId: customer2.id })).status,
        409,
      );
      const responses = await Promise.all([
        request("/sales", "POST", withVoucher),
        request("/sales", "POST", { ...withVoucher, requestKey: randomUUID() }),
      ]);
      assert.deepEqual(responses.map((v) => v.status).sort(), [200, 409]);
      const sale = await responses.find((v) => v.status === 200)!.json();
      assert.equal(sale.voucherDiscountAmount, 4000);
      assert.equal(sale.actualPrice, 96000);
      assert.equal(
        (
          await db.memberVoucher.findUniqueOrThrow({ where: { id: BigInt(voucher.id) } })
        ).usedTransactionId?.toString(),
        sale.id,
      );
      assert.equal(
        (await db.customer.findUniqueOrThrow({ where: { id: BigInt(customer.id) } }))
          .totalVisitCount,
        2,
      );
      const vouchers = await (await request(`/customers/${customer.id}/vouchers`)).json();
      assert.equal(vouchers[0].status, "USED");
    },
  );
  await t.test("voucher untuk semua menu kecuali yang tercantum (mis. smoothing)", async () => {
    const template = await saved("/voucher-templates", {
      name: "Promo Kecuali",
      active: true,
      discountType: "PERCENTAGE",
      discountValue: 20,
      minimumTransaction: 0,
      validityDays: 30,
      appliesToAll: true,
      treatmentIds: [secondTreatment.id],
      packageIds: [],
    });
    const guest = await saved("/customers", {
      name: `Kecuali ${prefix}`,
      address: "Bogor",
      phoneNumber: `kecuali-${prefix}`,
    });
    const voucher = await saved("/vouchers", { customerId: guest.id, templateId: template.id });
    const excluded = {
      treatmentType: "SINGLE",
      treatmentId: secondTreatment.id,
      employeeId: staff.id,
      price: 40000,
    };
    const sale = { ...saleInput, customerId: guest.id, voucherId: voucher.id };
    // Hanya menu yang dikecualikan: ditolak, voucher tidak hangus.
    const refused = await request("/sales", "POST", {
      ...sale,
      requestKey: randomUUID(),
      items: [excluded],
    });
    assert.equal(refused.status, 422);
    const mixed = await saved("/sales", {
      ...sale,
      requestKey: randomUUID(),
      items: [
        excluded,
        { treatmentType: "PACKAGE", treatmentPackageId: pack.id, employeeId: staff.id },
      ],
    });
    // 20% dari paket Rp60.000 saja.
    assert.equal(mixed.voucherDiscountAmount, 12000);
    assert.equal(mixed.actualPrice, 88000);
  });
  await t.test("pelanggan vs member dan voucher ulang tahun sekali setahun", async () => {
    const day = (offset = 0) =>
      new Date(Date.now() + 7 * 3600000 + offset * 86400000).toISOString().slice(0, 10);
    const today = day();
    const born = (date: string) => `1990-${date.slice(5)}`;
    const until = (start: string) => {
      const end = new Date(`${start}T00:00:00Z`);
      end.setUTCDate(end.getUTCDate() + 30);
      return `${end.toISOString().slice(0, 10)}T00:00:00.000+07:00`;
    };
    const template = await saved("/voucher-templates", {
      name: "Voucher Ulang Tahun",
      active: true,
      discountType: "PERCENTAGE",
      discountValue: 20,
      minimumTransaction: 0,
      validityDays: 30,
      appliesToAll: true,
      treatmentIds: [],
      packageIds: [],
    });
    const status = async (id: string) =>
      (await request(`/customers/${id}/birthday-voucher`)).json();

    // Pelanggan biasa: tanggal lahir tersimpan, tapi voucher khusus member.
    const guest = await saved("/customers", {
      name: `Pelanggan ${prefix}`,
      address: "Bogor",
      phoneNumber: `ultah-1-${prefix}`,
      birthDate: born(today),
    });
    assert.equal(guest.memberSince, null);
    assert.equal(guest.grantedVoucher, null);
    assert.equal((await status(guest.id)).reason, "not-member");
    assert.equal(
      (await request(`/customers/${guest.id}/birthday-voucher`, "POST", {})).status,
      409,
    );

    // Jadi member setelah ultahnya lewat (hari ini): voucher langsung terbit, 30 hari.
    const joined = await saved(`/customers/${guest.id}/membership`, {});
    assert.equal(joined.memberSince, today);
    assert.equal(joined.grantedVoucher.snapshotName, "Voucher Ulang Tahun");
    assert.equal(joined.grantedVoucher.expiresAt, until(today));
    assert.equal((await request(`/customers/${guest.id}/membership`, "POST", {})).status, 409);
    const claimed = await status(guest.id);
    assert.equal(claimed.eligible, false);
    assert.equal(claimed.reason, "no-window");
    assert.equal(claimed.voucher.id, joined.grantedVoucher.id);
    assert.equal(
      (await request(`/customers/${guest.id}/birthday-voucher`, "POST", {})).status,
      409,
    );
    assert.equal(
      (await request("/vouchers", "POST", { customerId: guest.id, templateId: template.id }))
        .status,
      409,
    );

    // Tanggal lahir: koreksi di hari yang sama boleh, setelah itu terkunci setahun.
    const corrected = await saved(`/customers/${guest.id}`, { birthDate: born(day(-1)) }, "PATCH");
    assert.equal(corrected.grantedVoucher, null);
    const lastChange = (days: number) =>
      db.customer.update({
        where: { id: BigInt(guest.id) },
        data: { birthDateChangedAt: new Date(Date.now() + 7 * 3600000 - days * 86400000) },
      });
    await lastChange(2);
    const locked = await request(`/customers/${guest.id}`, "PATCH", { birthDate: born(today) });
    assert.equal(locked.status, 409);
    assert.match((await locked.json()).message, /setahun sekali/);
    assert.equal(
      (await request(`/customers/${guest.id}`, "PATCH", { birthDate: null })).status,
      409,
    );
    assert.equal(
      (await request(`/customers/${guest.id}`, "PATCH", { name: `Pelanggan ${prefix} edit` }))
        .status,
      200,
    );
    await lastChange(366);
    await saved(`/customers/${guest.id}`, { birthDate: born(today) }, "PATCH");

    // Member tanpa tanggal lahir: menunggu ulang tahun keanggotaan; mengisi tanggal lahir
    // yang ultahnya sudah lewat langsung menerbitkan voucher.
    const fresh = await saved("/customers", {
      name: `Member baru ${prefix}`,
      address: "Bogor",
      phoneNumber: `ultah-2-${prefix}`,
      member: true,
    });
    assert.equal(fresh.memberSince, today);
    assert.equal(fresh.grantedVoucher, null);
    const waiting = await status(fresh.id);
    assert.equal(waiting.basis, "anniversary");
    assert.equal(waiting.next?.slice(0, 4), String(Number(today.slice(0, 4)) + 1));
    const filled = await saved(`/customers/${fresh.id}`, { birthDate: born(today) }, "PATCH");
    assert.equal(filled.grantedVoucher.expiresAt, until(today));

    // Member lama yang sedang di masa ultah: kasir menerbitkan sekali, berlaku sampai akhir masa.
    const start = day(-5);
    const regular = await db.customer.create({
      data: {
        name: `Member lama ${prefix}`,
        address: "Bogor",
        phoneNumber: `ultah-3-${prefix}`,
        birthDate: new Date(`${born(start)}T00:00:00Z`),
        memberSince: new Date(`${Number(today.slice(0, 4)) - 2}-01-10T00:00:00Z`),
        memberUntil: new Date(`${day(180)}T00:00:00Z`),
        lastVisitDate: new Date(),
        totalVisitCount: 0,
        visitCount: 0,
      },
    });
    const open = await status(String(regular.id));
    assert.equal(open.eligible, true);
    assert.equal(open.window.start.slice(5), start.slice(5));
    const issued = await Promise.all([
      request(`/customers/${regular.id}/birthday-voucher`, "POST", {}),
      request(`/customers/${regular.id}/birthday-voucher`, "POST", {}),
    ]);
    assert.deepEqual(issued.map((r) => r.status).sort(), [200, 409]);
    const voucher = await issued.find((r) => r.status === 200)!.json();
    assert.equal(voucher.expiresAt, until(open.window.start));

    // Pelanggan Umum tidak bisa jadi member; filter daftar member.
    assert.equal(
      (
        await request("/customers", "POST", {
          name: "Pelanggan Umum uji",
          address: "-",
          phoneNumber: `ultah-4-${prefix}`,
          member: true,
        })
      ).status,
      422,
    );
    const members = await (await request(`/customers?member=true&q=${prefix}`)).json();
    assert.deepEqual(
      members.data.map((v: { id: string }) => v.id).sort(),
      [guest.id, fresh.id, String(regular.id)].sort(),
    );
    const guests = await (await request(`/customers?member=false&q=${prefix}`)).json();
    assert.ok(guests.data.every((v: { memberSince: string | null }) => v.memberSince === null));

    // Akhiri keanggotaan: voucher yang sudah terbit tetap ada.
    const ended = await saved(`/customers/${guest.id}/membership`, {}, "DELETE");
    assert.equal(ended.memberSince, null);
    assert.equal((await status(guest.id)).voucher.status, "ACTIVE");
    assert.equal((await request(`/customers/${guest.id}/membership`, "DELETE", {})).status, 409);
    await db.voucherTemplate.update({
      where: { id: BigInt(template.id) },
      data: { active: false },
    });
  });
  await t.test(
    "masa berlaku member: segera berakhir, berakhir otomatis, perpanjangan",
    async () => {
      const today = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
      const tag = randomUUID();
      const asDate = (day: string) => new Date(`${day}T00:00:00Z`);
      const status = async (id: string) =>
        (await request(`/customers/${id}/birthday-voucher`)).json();
      const ids = async (query: string) =>
        (
          (await (await request(`/customers?q=${tag}&limit=100&${query}`)).json()).data as {
            id: string;
          }[]
        ).map((v) => v.id);

      // Pengaturan: 1–36 bulan, hanya angka bulat.
      const original = await (await request("/membership/settings")).json();
      assert.equal(typeof original.periodMonths, "number");
      for (const periodMonths of [0, 37, 1.5, "6"])
        assert.equal(
          (await request("/membership/settings", "PATCH", { periodMonths })).status,
          422,
        );
      assert.deepEqual(await saved("/membership/settings", { periodMonths: 6 }, "PATCH"), {
        periodMonths: 6,
      });

      // Daftar member: berlaku 6 bulan sejak hari ini.
      const joined = await saved("/customers", {
        name: `Masa member ${tag}`,
        address: "Bogor",
        phoneNumber: `masa-1-${tag}`,
        member: true,
      });
      assert.equal(joined.memberSince, today);
      assert.equal(joined.memberUntil, periodEnd(today, 6));
      assert.equal((await request(`/customers/${joined.id}/membership`, "POST", {})).status, 409);

      // Perpanjang: disambung dari tanggal berakhir; tanggal lama yang basi atau klik ganda → 409.
      const firstUntil = joined.memberUntil as string;
      assert.equal(
        (
          await request(`/customers/${joined.id}/membership/renew`, "POST", {
            currentUntil: today,
          })
        ).status,
        409,
      );
      const renewed = await Promise.all([
        request(`/customers/${joined.id}/membership/renew`, "POST", { currentUntil: firstUntil }),
        request(`/customers/${joined.id}/membership/renew`, "POST", { currentUntil: firstUntil }),
      ]);
      assert.deepEqual(renewed.map((r) => r.status).sort(), [200, 409]);
      const extended = await renewed.find((r) => r.status === 200)!.json();
      assert.equal(extended.memberSince, today);
      assert.equal(extended.memberUntil, periodEnd(addDays(firstUntil, 1), 6));
      assert.equal(
        await db.posAudit.count({
          where: { entityId: BigInt(joined.id), action: { in: ["MEMBER_JOIN", "MEMBER_RENEW"] } },
        }),
        2,
      );

      // Segera berakhir (sisa 5 hari): masih dapat benefit.
      const expiring = await db.customer.create({
        data: {
          name: `Hampir habis ${tag}`,
          address: "Bogor",
          phoneNumber: `masa-2-${tag}`,
          memberSince: asDate(addDays(today, -300)),
          memberUntil: asDate(addDays(today, 5)),
          lastVisitDate: new Date(),
          totalVisitCount: 0,
          visitCount: 0,
        },
      });
      const soon = await status(String(expiring.id));
      assert.equal(soon.member, true);
      assert.deepEqual(soon.membership, { state: "expiring", daysLeft: 5 });

      // Sudah berakhir 3 hari lalu, padahal sedang masa ultah: voucher ditolak, perpanjang = mulai lagi.
      const lapsed = await db.customer.create({
        data: {
          name: `Sudah habis ${tag}`,
          address: "Bogor",
          phoneNumber: `masa-3-${tag}`,
          birthDate: asDate(`1990-${today.slice(5)}`),
          memberSince: asDate(addDays(today, -400)),
          memberUntil: asDate(addDays(today, -3)),
          lastVisitDate: new Date(),
          totalVisitCount: 0,
          visitCount: 0,
        },
      });
      const expired = await status(String(lapsed.id));
      assert.equal(expired.member, false);
      assert.equal(expired.eligible, false);
      assert.equal(expired.reason, "member-expired");
      assert.deepEqual(expired.membership, { state: "expired", daysLeft: null });
      assert.equal(
        (await request(`/customers/${lapsed.id}/birthday-voucher`, "POST", {})).status,
        409,
      );
      assert.equal(
        (
          await request(`/customers/${lapsed.id}/membership/renew`, "POST", {
            currentUntil: addDays(today, -3),
          })
        ).status,
        409,
      );

      // Filter daftar per status hari ini.
      assert.deepEqual((await ids("membership=expiring")).sort(), [String(expiring.id)]);
      assert.deepEqual((await ids("membership=expired")).sort(), [String(lapsed.id)]);
      assert.deepEqual(
        (await ids("membership=active")).sort(),
        [joined.id, String(expiring.id)].sort(),
      );
      assert.deepEqual((await ids("member=true")).sort(), [joined.id, String(expiring.id)].sort());
      assert.ok((await ids("member=false")).includes(String(lapsed.id)));
      assert.ok(!(await ids("membership=none")).includes(String(lapsed.id)));
      assert.equal((await request("/customers?membership=lama")).status, 422);

      // Mulai lagi: tanggal mulai di-reset ke hari ini, periode dari pengaturan.
      const restarted = await saved(`/customers/${lapsed.id}/membership`, {});
      assert.equal(restarted.memberSince, today);
      assert.equal(restarted.memberUntil, periodEnd(today, 6));
      assert.deepEqual((await status(String(lapsed.id))).membership, {
        state: "active",
        daysLeft: Math.round((Date.parse(periodEnd(today, 6)) - Date.parse(today)) / 86400000),
      });

      // Database menolak member tanpa tanggal berakhir.
      await assert.rejects(
        db.customer.update({ where: { id: expiring.id }, data: { memberUntil: null } }),
      );
      await saved("/membership/settings", { periodMonths: original.periodMonths }, "PATCH");
    },
  );
  await t.test(
    "pencarian ulang tahun, riwayat, katalog dan ID besar berasal dari tabel PDF",
    async () => {
      const birthdays = await (await request("/customers?birthdayMonth=2&birthdayDay=29")).json();
      assert.ok(birthdays.data.some((v: { id: string }) => v.id === customer.id));
      assert.equal(
        birthdays.data.find((v: { id: string }) => v.id === customer.id).birthDate,
        "2000-02-29",
      );
      const history = await (await request(`/customers/${customer.id}/treatments`)).json();
      assert.equal(history.total, 4);
      assert.equal(history.customer.id, customer.id);
      assert.equal((await request(`/sales/${saleId}`)).status, 200);
      const catalog = await (await request("/catalog")).json();
      assert.deepEqual(
        catalog.treatments.find((v: { id: string }) => v.id === treatment.id).prices,
        [50000.25],
      );
      const largeId = 9007199254740993n;
      await db.customer.upsert({
        where: { id: largeId },
        create: {
          id: largeId,
          name: "ID besar",
          address: "",
          phoneNumber: `large-${prefix}`,
          lastVisitDate: new Date(),
          visitCount: 0,
          totalVisitCount: 0,
        },
        update: {},
      });
      assert.equal((await (await request(`/customers/${largeId}`)).json()).id, largeId.toString());
      assert.equal((await request("/customers/9223372036854775808")).status, 422);
    },
  );
  await t.test("keuangan dan payroll membuat pengeluaran pembayaran tepat satu kali", async () => {
    const financeCategory = await saved("/finance/categories", {
      categoryId: `EXP-${prefix}`,
      name: "Gaji",
    });
    await saved("/finance/expenses", {
      amount: 12500.25,
      date: "2026-04-01",
      vendor: "Toko",
      categoryId: financeCategory.categoryId,
    });
    const budget = await saved("/finance/budgets", {
      amount: 1000000,
      month: "2026-04",
      categoryId: financeCategory.categoryId,
    });
    await saved(`/finance/budgets/${budget.id}`, { amount: 2000000, month: "2026-04" }, "PATCH");
    await saved("/finance/recurring", {
      amount: 250000,
      name: "Internet",
      frequency: "MONTHLY",
      startDate: "2026-04-01",
      nextDueDate: "2026-05-01",
    });
    const reconciliation = await saved("/finance/reconciliations", {
      actualCash: 1000.25,
      expectedCash: 1100.25,
      date: "2026-04-01",
    });
    assert.equal(reconciliation.difference, -100);
    assert.equal(reconciliation.status, "DEFICIT");
    assert.equal(reconciliation.date, "2026-04-01");
    // Gaji dihitung server (SCRUM-19) untuk bulan berjalan, saat staf ini sudah mengerjakan item.
    const ratedService = await saved("/services", {
      ...treatmentInput,
      title: `Treatment payroll ${prefix}`,
      staffCommissionValue: 10,
    });
    await saved("/sales", {
      ...saleInput,
      requestKey: randomUUID(),
      items: [{ treatmentType: "SINGLE", treatmentId: ratedService.id, employeeId: staff.id }],
    });
    const shift = (value: string, delta: number) => {
      const [year, month] = value.split("-").map(Number);
      const index = year * 12 + month - 1 + delta;
      return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
    };
    const month = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 7);
    const values = {
      staffId: staff.id,
      baseSalary: 1000000,
      dailySalary: 100000,
      fridayBonusAmount: 20000,
      fridayBonusEnabled: true,
      targetBonusAmount: 50000,
      targetRevenue: 1,
    };
    assert.equal(
      (await request("/payroll", "POST", { staffId: staff.id, month, workDays: 20 })).status,
      422,
      "rekap tanpa pengaturan gaji ditolak",
    );
    await saved("/payroll/settings", {
      ...values,
      quarterlyRewardAmount: 5000,
      quarterlyRewardStartMonth: shift(month, -2),
    });
    assert.equal(
      (await request("/payroll/settings", "POST", { ...values, quarterlyRewardAmount: 0 })).status,
      409,
    );
    assert.equal(
      (
        await request("/payroll", "POST", {
          staffId: staff.id,
          month: shift(month, 1),
          workDays: 1,
        })
      ).status,
      422,
      "bulan yang belum dimulai ditolak",
    );
    const preview = await (await request(`/payroll/preview?month=${month}`)).json();
    const row = preview.rows.find((v: { staffId: string }) => v.staffId === staff.id);
    const recap = await (
      await request(`/reports/commissions?from=${preview.from}&to=${preview.to}`)
    ).json();
    const earned = recap.stylists.find((v: { id: string }) => v.id === staff.id);
    assert.ok(earned && earned.komisi > 0, "staf punya komisi bulan ini");
    assert.equal(row.komisi, earned.komisi);
    assert.ok(row.hariBertransaksi >= 1);
    assert.equal(row.draft.workDays, row.hariBertransaksi);
    assert.equal(row.payroll, null);
    const payroll = await saved("/payroll", { staffId: staff.id, month, workDays: 20 });
    assert.equal(payroll.dailySalary, 2000000, "uang harian = tarif × hari kerja");
    assert.equal(payroll.quarterlyReward, 5000, "bulan ke-3 sejak bulan mulai");
    assert.equal(payroll.targetBonusAmount, 50000, "omzet mencapai target");
    const commission = payroll.bonuses.find(
      (v: { title: string }) => v.title === "Komisi bagi hasil",
    );
    assert.equal(commission.amount, earned.komisi);
    assert.equal(
      (await request("/payroll", "POST", { staffId: staff.id, month, workDays: 20 })).status,
      409,
      "satu rekap per staf per bulan",
    );
    assert.equal(
      (
        await request(`/payroll/${payroll.id}/bonuses`, "POST", {
          title: "Komisi bagi hasil",
          amount: 1,
          date: preview.to,
        })
      ).status,
      422,
    );
    await saved(`/payroll/${payroll.id}/bonuses`, {
      title: "Bonus",
      amount: 10000,
      date: preview.to,
    });
    await saved(`/payroll/${payroll.id}/deductions`, {
      title: "Kasbon",
      amount: 25000,
      date: preview.to,
    });
    const paid = await Promise.all([
      saved(`/payroll/${payroll.id}/pay`, { paymentMethod: "CASH" }),
      saved(`/payroll/${payroll.id}/pay`, { paymentMethod: "CASH" }),
    ]);
    assert.equal(paid[0].financeExpenseId, paid[1].financeExpenseId);
    const expected = 1000000 + 2000000 + 20000 + 5000 + 50000 + earned.komisi + 10000 - 25000;
    assert.equal(
      (
        await db.financeExpense.findUniqueOrThrow({
          where: { id: BigInt(paid[0].financeExpenseId) },
        })
      ).amount,
      expected,
    );
    const after = await (await request(`/payroll/preview?month=${month}`)).json();
    const settled = after.rows.find((v: { staffId: string }) => v.staffId === staff.id).payroll;
    assert.ok(settled.paidAt);
    assert.equal(settled.total, expected);
    assert.equal(
      (
        await request(`/payroll/${payroll.id}/bonuses`, "POST", {
          title: "Sau",
          amount: 1,
          date: preview.to,
        })
      ).status,
      409,
    );
    assert.equal((await request("/finance")).status, 200);
    assert.equal((await request("/payroll")).status, 200);
  });
  await t.test("segmen RFM per member: kunjungan tanggal unik, tanpa Pelanggan Umum", async () => {
    // Data di 2031 supaya jendela 180 hari tidak tercampur subtest lain.
    const member = await saved("/customers", {
      name: `Member RFM ${prefix}`,
      address: "Bogor",
      phoneNumber: `rfm-${prefix}`,
    });
    const general = await db.customer.create({
      data: {
        name: `Pelanggan Umum ${prefix}`,
        address: "-",
        phoneNumber: `umum-${prefix}`,
        lastVisitDate: new Date("2031-01-01T00:00:00Z"),
        totalVisitCount: 0,
        visitCount: 0,
      },
    });
    const legacyOnly = await saved("/customers", {
      name: `Member buku ${prefix}`,
      address: "Bogor",
      phoneNumber: `buku-${prefix}`,
    });
    const outside = await saved("/customers", {
      name: `Member lama ${prefix}`,
      address: "Bogor",
      phoneNumber: `lama-${prefix}`,
    });
    const technical = await db.treatmentCategory.upsert({
      where: { id: 14n },
      create: { id: 14n, title: "Transaksi Buku Uji" },
      update: {},
    });
    const book = await db.treatment.create({
      data: {
        title: `Buku RFM ${prefix}`,
        active: true,
        categoryId: technical.id,
        priceType: "Fixed",
        prices: "[1000]",
      },
    });
    const visit = (customerId: string, date: string, price: number, treatmentId = treatment.id) =>
      db.customerTransaction.create({
        data: {
          customerId: BigInt(customerId),
          employeeId: BigInt(staff.id),
          actualPrice: price,
          paymentMethod: "CASH",
          date: new Date(date),
          items: {
            create: {
              price,
              treatmentType: "SINGLE",
              treatmentId: BigInt(treatmentId),
              employeeId: BigInt(staff.id),
            },
          },
        },
      });
    // Dua transaksi di hari yang sama = satu kunjungan.
    await visit(member.id, "2031-03-10T10:00:00Z", 50000);
    await visit(member.id, "2031-03-10T15:00:00Z", 30000);
    await visit(member.id, "2031-05-01T09:00:00Z", 20000);
    await visit(general.id.toString(), "2031-05-02T09:00:00Z", 40000);
    await visit(legacyOnly.id, "2031-05-03T09:00:00Z", 1000, book.id.toString());
    await visit(outside.id, "2030-12-02T09:00:00Z", 60000);

    const response = await request("/customers/segments?to=2031-05-31");
    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.from, "2030-12-03");
    assert.equal(result.to, "2031-05-31");
    assert.equal(result.lookbackDays, 180);
    const row = result.members.find((v: { id: string }) => v.id === member.id);
    assert.deepEqual(
      {
        name: row.name,
        phoneNumber: row.phoneNumber,
        frequency: row.frequency,
        lastVisit: row.lastVisit,
        recencyDays: row.recencyDays,
        monetary: row.monetary,
      },
      {
        name: `Member RFM ${prefix}`,
        phoneNumber: `rfm-${prefix}`,
        frequency: 2,
        lastVisit: "2031-05-01",
        recencyDays: 30,
        monetary: 100000,
      },
    );
    const ids = new Set(result.members.map((v: { id: string }) => v.id));
    assert.ok(!ids.has(general.id.toString()), "Pelanggan Umum bukan member");
    assert.ok(!ids.has(legacyOnly.id), "item kategori buku lama tidak dihitung");
    assert.ok(!ids.has(outside.id), "kunjungan di luar 180 hari tidak dihitung");
    assert.equal(result.summary.members, result.members.length);
    const counted = Object.values(result.summary.counts as Record<string, number>);
    assert.equal(
      counted.reduce((sum, count) => sum + count, 0),
      result.members.length,
    );
    const order = ["Champions", "Loyal", "Potensial", "At Risk", "Tidak Aktif"];
    const ranks = result.members.map((v: { segment: string }) => order.indexOf(v.segment));
    assert.ok(!ranks.includes(-1));
    assert.deepEqual(
      ranks,
      [...ranks].sort((a, b) => a - b),
      "urut per segmen",
    );

    assert.equal((await request("/customers/segments?to=2031-02-30")).status, 422);
    assert.equal((await request("/customers/segments?from=2031-01-01")).status, 422);
    assert.equal((await request("/customers/segments", "GET", undefined, "")).status, 401);
  });
  await t.test("laporan mengecualikan kategori buku hanya dari tren menu", async () => {
    const technical = await db.treatmentCategory.upsert({
      where: { id: 14n },
      create: { id: 14n, title: "Transaksi Buku Uji" },
      update: {},
    });
    const book = await db.treatment.create({
      data: {
        title: `Buku ${prefix}`,
        active: true,
        categoryId: technical.id,
        priceType: "Fixed",
        prices: "[12345]",
      },
    });
    await db.customerTransaction.create({
      data: {
        customerId: BigInt(customer.id),
        employeeId: BigInt(staff.id),
        actualPrice: 12345,
        paymentMethod: "CASH",
        date: new Date("2026-04-01T10:00:00Z"),
        items: {
          create: {
            price: 12345,
            treatmentType: "SINGLE",
            treatmentId: book.id,
            employeeId: BigInt(staff.id),
          },
        },
      },
    });
    const result = await (await request("/reports?from=2026-04-01&to=2026-04-01")).json();
    assert.ok(result.daily[0].totalOmzet >= 12345);
    assert.ok(!result.treatments.some((v: { id: string }) => v.id === book.id.toString()));
    assert.equal(result.caveats.length, 6);
    assert.ok(result.summary.omzet >= 12345 && result.summary.transaksi >= 1);
    assert.equal(result.previousFrom, "2026-03-31");
    assert.ok(result.payments.some((v: { metode: string }) => v.metode === "CASH"));
    assert.ok(!result.categories.some((v: { kategori: string }) => v.kategori === technical.title));
    const worker = result.staff.find((v: { id: string }) => v.id === staff.id);
    assert.ok(worker.perluReview >= 1, "menu tanpa tarif komisi ditandai perlu review");
    // Rekap komisi memakai aturan yang sama dengan dashboard dan bisa dirinci per kategori/item.
    const recap = await (
      await request(`/reports/commissions?from=2026-04-01&to=2026-04-01&staffId=${staff.id}`)
    ).json();
    const stylist = recap.stylists.find((v: { id: string }) => v.id === staff.id);
    assert.equal(stylist.komisi, worker.komisi);
    assert.equal(stylist.perluReview, worker.perluReview);
    const rows = recap.categories.filter((v: { staffId: string }) => v.staffId === staff.id);
    const sum = (key: "komisi" | "item") =>
      rows.reduce((total: number, v: Record<string, number>) => total + v[key], 0);
    assert.equal(sum("komisi"), stylist.komisi);
    assert.equal(sum("item"), stylist.item);
    assert.ok(
      rows.some(
        (v: { review: boolean; kategori: string }) => v.review && v.kategori === "Perlu review",
      ),
    );
    const unpriced = recap.items.find((v: { menu: string }) => v.menu === book.title);
    assert.equal(unpriced.persen, null);
    assert.equal(unpriced.komisi, 0);
    assert.equal(unpriced.tanggal, "2026-04-01T10:00:00");
    assert.equal(
      (await (await request("/reports/commissions?from=2026-04-01&to=2026-04-01")).json()).items,
      null,
      "detail item hanya dikirim untuk satu stylist",
    );
    const recapCsv = await request("/reports/commissions/export?from=2026-04-01&to=2026-04-01");
    assert.match(recapCsv.headers.get("content-type")!, /text\/csv/);
    const recapText = await recapCsv.text();
    assert.match(recapText, /"Stylist"/);
    assert.match(recapText, /Perlu review: menu tanpa tarif komisi/);
    // Kolom date berisi jam dinding WIB: transaksi 01.00 WIB tetap masuk hari itu.
    await db.customerTransaction.create({
      data: {
        customerId: BigInt(customer.id),
        employeeId: BigInt(staff.id),
        actualPrice: 777,
        paymentMethod: "CASH",
        date: new Date("2026-04-02T01:00:00Z"),
      },
    });
    const early = await (await request("/reports?from=2026-04-02&to=2026-04-02")).json();
    assert.ok(early.summary.transaksi >= 1, "transaksi dini hari tidak boleh bergeser ke kemarin");
    assert.equal(early.daily[0]?.tanggal, "2026-04-02");
    const insight = await request("/reports/insights?to=2026-04-01");
    assert.equal(insight.status, 200);
    assert.equal((await insight.json()).insufficientData, true);
    const csv = await request("/export?from=2026-04-01&to=2026-04-01");
    assert.match(csv.headers.get("content-type")!, /text\/csv/);
    assert.match(await csv.text(), /Waktu WIB/);
  });
  await t.test("tarif komisi dibekukan per item saat transaksi", async () => {
    const stylist = await saved("/staff", { name: `Staf tarif ${prefix}`, active: true });
    const rated = { ...treatmentInput, title: `Tarif ${prefix}`, staffCommissionValue: 10 };
    const menu = await saved("/services", rated);
    const unrated = { ...rated, title: `Tanpa tarif ${prefix}`, staffCommissionValue: null };
    const pending = await saved("/services", unrated);
    const sell = (treatmentId: string) =>
      saved("/sales", {
        requestKey: randomUUID(),
        customerId: customer2.id,
        employeeId: stylist.id,
        paymentMethod: "CASH",
        items: [{ treatmentType: "SINGLE", treatmentId, employeeId: stylist.id }],
      });
    const before = await sell(menu.id);
    assert.equal(before.items[0].commissionPercent, 10);
    assert.equal((await sell(pending.id)).items[0].commissionPercent, null);
    await saved(`/services/${menu.id}`, { ...rated, staffCommissionValue: 20 }, "PATCH");
    await saved(`/services/${pending.id}`, { ...unrated, staffCommissionValue: 15 }, "PATCH");
    const after = await sell(menu.id);
    assert.equal(after.items[0].commissionPercent, 20);
    const day = before.date.slice(0, 10);
    const recap = await (
      await request(`/reports/commissions?from=${day}&to=${day}&staffId=${stylist.id}`)
    ).json();
    const rates = (title: string) =>
      recap.items
        .filter((v: { menu: string }) => v.menu === title)
        .map((v: { persen: number | null }) => v.persen)
        .sort();
    assert.deepEqual(rates(menu.title), [10, 20], "transaksi lama tetap memakai tarif lamanya");
    assert.deepEqual(rates(pending.title), [15], "item tanpa tarif mengikuti tarif menu terbaru");
  });
  await t.test("paket membagi harga pro-rata dan membulatkan komisi per treatment", async () => {
    const stylist = await saved("/staff", { name: `Staf paket ${prefix}`, active: true });
    const body = { ...treatmentInput, title: `Perawatan paket ${prefix}` };
    const first = await saved("/services", {
      ...body,
      priceType: "Option",
      prices: [150000, 100000],
      staffCommissionValue: 15,
    });
    const second = await saved("/services", {
      ...body,
      title: `Facial paket ${prefix}`,
      prices: [50000],
      staffCommissionValue: 5,
    });
    const pack = await saved("/packages", {
      title: `Paket pro-rata ${prefix}`,
      active: true,
      price: 100055,
      treatmentIds: [first.id, second.id],
    });
    const sell = () =>
      saved("/sales", {
        requestKey: randomUUID(),
        customerId: customer2.id,
        employeeId: stylist.id,
        paymentMethod: "CASH",
        items: [{ treatmentType: "PACKAGE", treatmentPackageId: pack.id, employeeId: stylist.id }],
      });
    const sale = await sell();
    assert.equal(Math.round((sale.items[0].price * sale.items[0].commissionPercent) / 100), 11674);
    await saved("/services/" + first.id, { ...body, staffCommissionValue: null }, "PATCH");
    const pending = await sell();
    assert.equal(pending.items[0].commissionPercent, null);
    const day = sale.date.slice(0, 10);
    const recap = await (
      await request(`/reports/commissions?from=${day}&to=${day}&staffId=${stylist.id}`)
    ).json();
    assert.deepEqual(
      recap.items
        .map((item: { komisi: number }) => item.komisi)
        .sort((a: number, b: number) => a - b),
      [0, 11674],
    );
  });
  await t.test("reservasi publik, konfirmasi, tolak dan selesai lewat transaksi", async () => {
    await db.rateLimit.deleteMany();
    const anonymous = (path: string, method = "GET", body?: unknown) =>
      request(path, method, body, "");
    const options = await (await anonymous("/public/appointment-options")).json();
    const menu = await saved("/services", { ...treatmentInput, title: `Reservasi ${prefix}` });
    const retired = await saved("/services", {
      ...treatmentInput,
      title: `Lama ${prefix}`,
      active: false,
    });
    const fresh = await (await anonymous("/public/appointment-options")).json();
    assert.ok(fresh.treatments.some((v: { id: string }) => v.id === menu.id));
    assert.ok(!fresh.treatments.some((v: { id: string }) => v.id === retired.id));
    assert.ok(!("staffCommissionValue" in fresh.treatments[0]), "tarif komisi tidak publik");
    assert.ok(fresh.staff.every((v: object) => Object.keys(v).sort().join() === "id,name"));
    assert.deepEqual(options.slots.slice(0, 2), ["09:00", "10:00"]);
    const shift = (days: number) =>
      new Date(new Date(`${options.today}T00:00:00Z`).getTime() + days * 86400000)
        .toISOString()
        .slice(0, 10);
    const day = shift(1);
    // Database _test dipakai ulang: booking dan penutupan run sebelumnya ikut memakai kuota.
    await db.appointment.deleteMany();
    await db.appointmentClosure.deleteMany();
    await db.appointmentSetting.update({ where: { id: 1 }, data: { slotCapacity: 3 } });
    const digits = String(Date.now()).slice(-8);
    const member = await saved("/customers", {
      name: `Member RSV ${prefix}`,
      address: "Bogor",
      phoneNumber: `+62 857-${digits}`,
    });
    const details = {
      customerName: "Zahra Uji",
      phoneNumber: `0857${digits}`,
      date: day,
      time: "10:00",
      staffId: staff.id,
      notes: "Wisuda jam 13.00",
      items: [{ treatmentId: menu.id }, { treatmentPackageId: pack.id }],
    };
    const form = { ...details, consent: true };
    const sent = await anonymous("/public/appointments", "POST", form);
    const receipt = await sent.json();
    assert.equal(sent.status, 200, JSON.stringify(receipt));
    assert.match(receipt.code, /^RSV-\d{4,}$/);
    assert.equal(receipt.status, "NEW");
    assert.deepEqual(receipt.items, [menu.title, "Paket Uji"]);
    assert.ok(!("customerId" in receipt), "status member tidak dibocorkan ke publik");
    const rejected = async (patch: Record<string, unknown>, status = 422) => {
      const response = await anonymous("/public/appointments", "POST", { ...form, ...patch });
      assert.equal(response.status, status, JSON.stringify(patch));
      return (await response.json()).message as string;
    };
    assert.match(await rejected({ date: shift(-1) }), /hari ini dan 30 hari/);
    assert.match(await rejected({ date: shift(31) }), /hari ini dan 30 hari/);
    await rejected({ time: "10:30" });
    await rejected({ consent: false });
    assert.match(await rejected({ items: [{ treatmentId: retired.id }] }), /tidak tersedia/);
    assert.match(await rejected({}, 409), /sudah terkirim/);
    await saved("/public/appointments", { ...form, time: "11:00", staffId: null });
    await saved("/public/appointments", { ...form, time: "13:00", source: "CHATBOT" });
    assert.match(await rejected({ time: "14:00" }, 409), /3 reservasi aktif/);

    assert.equal((await anonymous(`/appointments?date=${day}`)).status, 401);
    const list = await (await request(`/appointments?date=${day}`)).json();
    const mine = list.appointments.filter(
      (v: { phoneNumber: string }) => v.phoneNumber === form.phoneNumber,
    );
    assert.deepEqual(
      mine.map((v: { time: string }) => v.time),
      ["10:00", "11:00", "13:00"],
    );
    const [first, second, third] = mine;
    assert.equal(first.code, receipt.code);
    assert.equal(first.customerId, member.id, "nomor yang sama ditautkan ke member");
    assert.equal(first.staff.id, staff.id);
    assert.equal(third.source, "CHATBOT");
    assert.ok(list.counts.NEW >= 3);
    assert.ok(list.perStaff.some((v: { staffId: string | null }) => v.staffId === null));
    assert.ok(list.pendingNew.total >= 3);
    const calendar = await (
      await request(`/appointments/calendar?month=${day.slice(0, 7)}`)
    ).json();
    assert.ok(
      calendar.days.some((v: { date: string; total: number }) => v.date === day && v.total >= 3),
    );

    const status = (id: string, body: unknown) =>
      request(`/appointments/${id}/status`, "PATCH", body);
    assert.equal((await status(first.id, { status: "CONFIRMED" })).status, 200);
    assert.equal((await status(first.id, { status: "CONFIRMED" })).status, 200, "idempoten");
    assert.equal((await status(second.id, { status: "CANCELLED" })).status, 422);
    const cancelled = await saved(
      `/appointments/${second.id}/status`,
      { status: "CANCELLED", reason: "Jadwal penuh" },
      "PATCH",
    );
    assert.equal(cancelled.cancelReason, "Jadwal penuh");
    assert.equal((await status(second.id, { status: "CONFIRMED" })).status, 409);

    const sale = {
      requestKey: randomUUID(),
      customerId: member.id,
      employeeId: staff.id,
      paymentMethod: "CASH",
      appointmentId: first.id,
      items: [{ treatmentType: "SINGLE", treatmentId: menu.id, employeeId: staff.id }],
    };
    const paid = await saved("/sales", sale);
    assert.equal((await saved("/sales", sale)).id, paid.id, "retry tetap transaksi yang sama");
    const done = await (await request(`/appointments/${first.id}`)).json();
    assert.equal(done.status, "DONE");
    assert.equal(done.transactionId, paid.id);
    assert.equal(done.transaction.actualPrice, paid.actualPrice);
    const again = await request("/sales", "POST", { ...sale, requestKey: randomUUID() });
    assert.equal(again.status, 409, "reservasi hanya dibayar sekali");
    assert.equal((await status(first.id, { status: "CANCELLED", reason: "x" })).status, 409);
    const cancelledSale = await request("/sales", "POST", {
      ...sale,
      requestKey: randomUUID(),
      appointmentId: second.id,
    });
    assert.equal(cancelledSale.status, 409);

    const logged = await saved("/appointments", {
      ...details,
      time: "10:30",
      source: "WHATSAPP",
    });
    assert.equal(logged.status, "CONFIRMED", "reservasi WA dari kasir langsung dikonfirmasi");
    assert.equal(logged.source, "WHATSAPP");
    assert.equal(logged.customerId, member.id, "tanpa pilihan kasir tetap tertaut lewat nomor");
    const other = await saved("/customers", {
      name: `Member Pilihan ${prefix}`,
      address: "Bogor",
      phoneNumber: `0858${digits}`,
    });
    const chosen = await saved("/appointments", {
      ...details,
      time: "10:45",
      source: "PHONE",
      customerId: other.id,
    });
    assert.equal(chosen.customerId, other.id, "member pilihan kasir dipakai walau nomornya beda");
    const missing = await request("/appointments", "POST", {
      ...details,
      time: "11:15",
      source: "PHONE",
      customerId: "999999999999",
    });
    assert.equal(missing.status, 422);
    assert.match((await missing.json()).message, /Member tidak ditemukan/);

    await db.rateLimit.deleteMany();
    const statuses = [];
    for (let i = 0; i < 11; i++)
      statuses.push((await anonymous("/public/appointments", "POST", {})).status);
    assert.deepEqual(statuses, [...Array(10).fill(422), 429]);
    await db.rateLimit.deleteMany();
  });
  await t.test("jadwal reservasi: kuota per jam, penutupan dan ubah jadwal", async () => {
    await db.appointment.deleteMany();
    await db.appointmentClosure.deleteMany();
    await db.appointmentSetting.update({ where: { id: 1 }, data: { slotCapacity: 3 } });
    await db.rateLimit.deleteMany();
    const today = (await (await request("/public/appointment-options")).json()).today as string;
    const weekday = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();
    const next = (matches: (day: number) => boolean) => {
      let date = addDays(today, 1);
      while (!matches(weekday(date))) date = addDays(date, 1);
      return date;
    };
    const day = next((value) => value !== 5);
    const friday = next((value) => value === 5);
    let phone = Number(String(Date.now()).slice(-8));
    const input = (patch: Record<string, unknown> = {}) => ({
      customerName: "Pelanggan Jadwal",
      phoneNumber: `0856${String(phone++).padStart(8, "0").slice(-8)}`,
      date: day,
      time: "10:00",
      staffId: null,
      items: [{ treatmentId: treatment.id }],
      ...patch,
    });
    const publicBook = async (patch: Record<string, unknown> = {}) => {
      await db.rateLimit.deleteMany();
      return request("/public/appointments", "POST", { ...input(patch), consent: true }, "");
    };
    const refused = async (patch: Record<string, unknown>, status: number, message: RegExp) => {
      const response = await publicBook(patch);
      assert.equal(response.status, status, JSON.stringify(patch));
      assert.match((await response.json()).message, message);
    };
    const publicDay = async (date = day) => {
      const path = `/public/appointment-availability?month=${date.slice(0, 7)}`;
      const response = await request(path, "GET", undefined, "");
      assert.equal(response.status, 200);
      const body = await response.json();
      return body.days.find((v: { date: string }) => v.date === date);
    };
    const slot = async (time: string, date = day) =>
      (await publicDay(date)).slots.find((v: { time: string }) => v.time === time);
    const staffBook = (patch: Record<string, unknown> = {}) =>
      saved("/appointments", { ...input(patch), source: "PHONE" });

    assert.equal((await slot("10:00")).state, "OPEN");
    assert.equal((await publicBook({ staffId: staff.id })).status, 200);
    assert.deepEqual((await slot("10:00")).busyStaff, [staff.id]);
    await refused({ staffId: staff.id }, 409, /Stylist itu sudah ada janji/);
    const moved = await staffBook({ time: "10:30" });
    assert.equal((await slot("10:00")).state, "LAST", "10.30 memakai kuota jam 10.00");

    const race = await Promise.all(
      Array.from({ length: 5 }, () =>
        request("/public/appointments", "POST", { ...input(), consent: true }, ""),
      ),
    );
    assert.deepEqual(
      race.map((response) => response.status).sort(),
      [200, 409, 409, 409, 409],
      "hanya satu yang mendapat tempat terakhir",
    );
    assert.equal((await slot("10:00")).state, "FULL");
    await refused({}, 409, /penuh/);
    const extra = await staffBook({});
    assert.equal(extra.status, "CONFIRMED", "kasir tetap boleh mencatat di jam penuh");

    const publicBody = JSON.stringify(await publicDay());
    for (const secret of ["Pelanggan Jadwal", "0856", "used", "capacity", "reason"])
      assert.ok(!publicBody.includes(secret), `jadwal publik memuat ${secret}`);

    const move = (id: string, body: unknown) => request(`/appointments/${id}`, "PATCH", body);
    const rescheduled = await saved(
      `/appointments/${moved.id}`,
      { date: friday, time: "13:15", staffId: staff.id },
      "PATCH",
    );
    assert.deepEqual(
      [rescheduled.date, rescheduled.time, rescheduled.staffId, rescheduled.status],
      [friday, "13:15", staff.id, "CONFIRMED"],
    );
    assert.equal(rescheduled.code, moved.code);
    assert.equal(
      await db.posAudit.count({
        where: { action: "APPOINTMENT_RESCHEDULE", entityId: BigInt(moved.id) },
      }),
      1,
    );
    assert.equal(
      (await move(moved.id, { date: friday, time: "13:10", staffId: null })).status,
      422,
    );
    const past = { date: addDays(today, -1), time: "13:00", staffId: null };
    assert.equal((await move(moved.id, past)).status, 422);
    const unknown = { date: friday, time: "13:15", staffId: "999999999999" };
    assert.equal((await move(moved.id, unknown)).status, 422);
    await saved(`/appointments/${extra.id}/status`, { status: "CANCELLED", reason: "x" }, "PATCH");
    const again = await move(extra.id, { date: friday, time: "14:00", staffId: null });
    assert.equal(again.status, 409, "yang dibatalkan tidak bisa dipindah");
    // Satu pindah dan satu dibatalkan: jam 10.00 berisi dua lagi.
    assert.equal((await slot("10:00")).state, "LAST");
    assert.equal((await publicBook()).status, 200, "tempat yang dibebaskan bisa dipesan lagi");

    await refused({ date: friday, time: "09:00" }, 422, /tidak tersedia di hari/);
    assert.equal((await publicBook({ date: friday, time: "17:00" })).status, 200);

    // Hari ini: yang lewat atau kurang dari 1 jam lagi ditolak, kasir tetap boleh mencatat.
    const now = await publicDay(today);
    const late = now.slots.filter(({ state }: { state: string }) =>
      ["PASSED", "SOON"].includes(state),
    );
    for (const { time, state } of late.slice(-2)) {
      await refused({ date: today, time }, 409, state === "SOON" ? /1 jam sebelumnya/ : /lewat/);
      assert.equal((await staffBook({ date: today, time })).status, "CONFIRMED");
    }

    const closeHour = { date: day, time: "15:00", reason: "Acara keluarga" };
    await staffBook({ time: "15:30" });
    const settings = await saved("/appointments/closures", closeHour);
    const closed = settings.closures.find((v: { time: string }) => v.time === "15:00");
    assert.deepEqual([closed.date, closed.reason, closed.booked], [day, "Acara keluarga", 1]);
    assert.equal((await request("/appointments/closures", "POST", closeHour)).status, 409);
    assert.equal((await slot("15:00")).state, "CLOSED");
    await refused({ time: "15:00" }, 409, /ditutup/);
    const list = await (await request(`/appointments?date=${day}`)).json();
    const hour = (time: string) => list.hours.find((v: { time: string }) => v.time === time);
    assert.equal(list.capacity, 3);
    assert.equal(hour("10:00").used, 3);
    assert.equal(hour("15:00").closure.reason, "Acara keluarga");

    const wholeDay = await saved("/appointments/closures", { date: day, time: null });
    assert.deepEqual(
      wholeDay.closures.map((v: { time: string | null }) => v.time),
      [null],
      "tutup seharian menggantikan penutupan per jam",
    );
    assert.equal(wholeDay.closures[0].booked, 4);
    assert.equal((await publicDay()).state, "CLOSED");
    await refused({ time: "16:00" }, 409, /Salon tutup/);
    assert.equal((await staffBook({ time: "16:00" })).status, "CONFIRMED");
    const month = `/appointments/calendar?month=${day.slice(0, 7)}`;
    const calendar = await (await request(month)).json();
    assert.ok(calendar.closures.some((v: { date: string }) => v.date === day));
    const entry = calendar.days.find((v: { date: string }) => v.date === day);
    assert.equal(entry.total, entry.appointments.length);
    const path = `/appointments/closures/${wholeDay.closures[0].id}`;
    assert.equal((await request(path, "DELETE", {})).status, 200);
    assert.equal((await request(path, "DELETE", {})).status, 404);
    assert.equal((await slot("15:00")).state, "OPEN");

    assert.equal((await slot("16:00")).state, "OPEN");
    await saved("/appointments/settings", { slotCapacity: 1 }, "PATCH");
    assert.equal((await slot("16:00")).state, "FULL", "kuota baru langsung berlaku");
    const staffView = await (
      await request(`/appointments/availability?month=${day.slice(0, 7)}`)
    ).json();
    assert.equal(staffView.capacity, 1);
    await saved("/appointments/settings", { slotCapacity: 3 }, "PATCH");
    for (const [target, method] of [
      ["/appointments/settings", "GET"],
      [`/appointments/availability?month=${day.slice(0, 7)}`, "GET"],
      [`/appointments/${moved.id}`, "PATCH"],
      ["/appointments/closures", "POST"],
    ] as const) {
      const body = method === "GET" ? undefined : {};
      assert.equal((await request(target, method, body, "")).status, 401, target);
    }
    await db.rateLimit.deleteMany();
  });
  await t.test("tutup kasir: ringkasan, modal otomatis, sekali per hari dan koreksi", async () => {
    // Database _test dipakai ulang; tutup kasir hanya boleh sekali per tanggal.
    await db.cashReconciliation.deleteMany({ where: { openingCash: { not: null } } });
    const day = async (date?: string) => {
      const response = await request(`/cash-closings${date ? `?date=${date}` : ""}`);
      assert.equal(response.status, 200);
      return response.json();
    };
    const rupiah = (value: number) => Math.round(value * 100);
    const start = await day();
    const today = start.today as string;
    const shift = (days: number) =>
      new Date(new Date(`${today}T00:00:00Z`).getTime() + days * 86400000)
        .toISOString()
        .slice(0, 10);
    const yesterday = shift(-1);
    const close = (body: Record<string, unknown>) => request("/cash-closings", "POST", body);
    assert.equal(start.closing, null);
    assert.equal(start.lastOpening, null);
    assert.equal(start.history.length, 7);
    const auto = await close({ date: today, openingCashMode: "AUTO", actualCash: 0 });
    assert.equal(auto.status, 422, "otomatis butuh tutup kasir sebelumnya");

    const qris = await saved("/sales", {
      ...saleInput,
      requestKey: randomUUID(),
      paymentMethod: "QRIS",
      verified: true,
    });
    const cash = await saved("/sales", { ...saleInput, requestKey: randomUUID() });
    const summary = await day();
    assert.equal(summary.sales.QRIS.count, start.sales.QRIS.count + 1);
    assert.equal(
      rupiah(summary.sales.QRIS.total),
      rupiah(start.sales.QRIS.total) + rupiah(qris.actualPrice),
    );
    assert.equal(
      rupiah(summary.sales.CASH.total),
      rupiah(start.sales.CASH.total) + rupiah(cash.actualPrice),
    );
    assert.equal(summary.sales.transactionCount, start.sales.transactionCount + 2);

    const before = await day(yesterday);
    const previous = await saved("/cash-closings", {
      date: yesterday,
      openingCashMode: "MANUAL",
      openingCash: 200000,
      actualCash: 200000 + before.sales.CASH.total,
    });
    assert.equal(previous.status, "MATCH");
    assert.equal(previous.openingCashSource, "MANUAL");

    const cashSales = summary.sales.CASH.total;
    const expected = (rupiah(200000) + rupiah(cashSales) - rupiah(20000)) / 100;
    const values = {
      openingCashMode: "AUTO",
      cashOut: 20000,
      cashOutNote: "Beli sabun",
      actualCash: expected - 5000,
      qrisChecked: true,
      transferChecked: false,
    };
    const noNote = await close({ date: today, ...values });
    assert.equal(noNote.status, 422);
    assert.match((await noNote.json()).message, /catatan selisih/);
    assert.equal((await close({ date: today, ...values, cashOutNote: "" })).status, 422);
    const tooMuch = await close({ date: today, ...values, cashOut: 999999999, notes: "x" });
    assert.equal(tooMuch.status, 422, "kas keluar tidak boleh membuat kas seharusnya negatif");
    const closed = await saved("/cash-closings", {
      date: today,
      ...values,
      notes: "Kembalian kurang",
    });
    assert.equal(closed.openingCash, 200000);
    assert.equal(closed.openingCashSource, "AUTO");
    assert.equal(rupiah(closed.expectedCash), rupiah(expected));
    assert.equal(closed.difference, -5000);
    assert.equal(closed.status, "DEFICIT");
    assert.equal(closed.sales.QRIS.count, summary.sales.QRIS.count);
    assert.equal(closed.cashierName, "Admin Uji");
    assert.equal(closed.date, today);
    assert.match(closed.createdAt, /\+07:00$/);
    const twice = await close({ date: today, ...values, notes: "Kembalian kurang" });
    assert.equal(twice.status, 409, "tutup kasir hanya sekali per tanggal");
    assert.equal(
      await db.posAudit.count({
        where: { action: "CASH_CLOSING_CREATED", entityId: BigInt(closed.id) },
      }),
      1,
    );

    const late = await saved("/sales", { ...saleInput, requestKey: randomUUID() });
    const after = await day();
    assert.equal(after.closing.id, closed.id);
    assert.equal(after.canCorrect, true);
    assert.equal(after.lateSales.count, 1);
    assert.equal(rupiah(after.lateSales.cash), rupiah(late.actualPrice));
    assert.equal(after.lastOpening.amount, 200000);
    assert.equal(after.lastOpening.date, yesterday);
    assert.deepEqual(
      after.history
        .slice(0, 2)
        .map((h: { date: string; closing: object | null }) => [h.date, !!h.closing]),
      [
        [today, true],
        [yesterday, true],
      ],
    );

    const corrected = (rupiah(expected) + rupiah(late.actualPrice)) / 100;
    const hundreds = Math.floor(corrected / 100000);
    const fixed = await saved(
      `/cash-closings/${closed.id}`,
      {
        ...values,
        actualCash: corrected,
        notes: null,
        denominations: {
          counts: { "100000": hundreds },
          coins: (rupiah(corrected) - hundreds * 100000 * 100) / 100,
        },
      },
      "PATCH",
    );
    assert.equal(fixed.status, "MATCH", "koreksi menghitung ulang penjualan setelah tutup");
    assert.equal(rupiah(fixed.cashSales), rupiah(cashSales) + rupiah(late.actualPrice));
    assert.equal((await day()).lateSales.count, 0);
    assert.equal(
      await db.posAudit.count({
        where: { action: "CASH_CLOSING_UPDATED", entityId: BigInt(closed.id) },
      }),
      1,
    );

    await db.cashReconciliation.update({
      where: { id: BigInt(previous.id) },
      data: { createdAt: new Date(`${yesterday}T20:00:00Z`) },
    });
    const stale = await request(`/cash-closings/${previous.id}`, "PATCH", {
      openingCashMode: "MANUAL",
      openingCash: 200000,
      actualCash: 200000 + before.sales.CASH.total,
    });
    assert.equal(stale.status, 409, "koreksi hanya di hari yang sama");
    assert.equal((await request(`/cash-closings?date=${shift(1)}`)).status, 422);
    const old = await close({
      date: shift(-31),
      openingCashMode: "MANUAL",
      openingCash: 0,
      actualCash: 0,
    });
    assert.equal(old.status, 422);
    assert.equal((await request("/cash-closings", "GET", undefined, "")).status, 401);
  });
  await t.test(
    "penggantian password mencabut sesi admin lama dan logout mencabut sesi baru",
    async () => {
      for (const body of [
        { password: "password-admin-berubah" },
        { username: "admin-lain" },
        { password: "password-admin-berubah", currentPassword: "salah" },
        { username: "admin-lain", currentPassword: "salah" },
      ])
        assert.equal((await request("/me", "PATCH", body)).status, 422, JSON.stringify(body));
      // Gagal mengganti tidak memutus sesi, dan nama boleh diubah tanpa kata sandi.
      assert.equal((await saved("/me", { name: "Admin Baru" }, "PATCH")).name, "Admin Baru");
      const unchanged = await (await request("/me")).json();
      assert.equal(unchanged.username, "admin-test");

      await saved(
        "/me",
        { password: "password-admin-berubah", currentPassword: password },
        "PATCH",
      );
      assert.equal((await request("/me")).status, 401);
      const login = await request("/auth/login", "POST", {
        username: "admin-test",
        password: "password-admin-berubah",
      });
      assert.equal(login.status, 200);
      cookie = login.headers.get("set-cookie")!.split(";")[0];
      assert.equal((await request("/me")).status, 200);
      assert.equal((await request("/auth/logout", "POST", {})).status, 200);
      assert.equal((await request("/me")).status, 401);
    },
  );
});
