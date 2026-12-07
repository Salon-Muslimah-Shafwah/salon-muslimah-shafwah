import { after, test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { randomUUID } from "node:crypto";
import { createApp } from "../../src/app.js";
import { db } from "../../src/db.js";
import { hashPassword } from "../../src/lib/password.js";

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

test("API operasional menggunakan tabel PDF dan satu admin", async (t) => {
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
    },
    update: { username: "admin-test", password: await hashPassword(password) },
  });
  await t.test("database membatasi satu admin dan login memakai bcrypt/username", async () => {
    await assert.rejects(() =>
      db.admin.create({
        data: { id: 2n, name: "Admin kedua", username: "other", password: "test" },
      }),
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
  await t.test(
    "penggantian password mencabut sesi admin lama dan logout mencabut sesi baru",
    async () => {
      await saved("/me", { password: "password-admin-berubah" }, "PATCH");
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
