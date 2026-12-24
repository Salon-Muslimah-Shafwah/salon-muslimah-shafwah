import { after, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { createServer, type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";
import { createApp } from "../../src/app.js";
import { db } from "../../src/db.js";
import { hashPassword } from "../../src/lib/password.js";
import { addDays, dateValue, wallTime } from "../../src/lib/rules.js";
import { cancelOverdue } from "../../src/services/appointments.js";
import { queueReminders, sendNext } from "../../src/services/whatsapp-worker.js";

// Tes ini menghapus reservasi, jadi hanya boleh berjalan di database tes.
assert.ok(
  new URL(process.env.DATABASE_URL ?? "postgresql://localhost/missing").pathname.endsWith("_test"),
  "Gunakan database terpisah dengan nama berakhiran _test.",
);

// WAHA palsu: hanya endpoint yang dipakai whatsapp-gateway.ts. Tidak ada pesan sungguhan.
type Sent = { chatId: string; text: string; session: string; linkPreview: boolean };
const KEY = "kunci-gateway-tes";
const sent: Sent[] = [];
const calls: string[] = [];
let session: { status: string; me?: unknown } | null = null;
let registered = true;
let sendReply: { status: number; json?: unknown; hang?: boolean } = { status: 201, json: {} };
const fake = createServer(async (request: IncomingMessage, response) => {
  let raw = "";
  for await (const chunk of request) raw += chunk;
  const path = new URL(request.url!, "http://x").pathname;
  calls.push(`${request.method} ${path}`);
  const answer = (status: number, json: unknown) => {
    response.writeHead(status, { "content-type": "application/json" });
    response.end(JSON.stringify(json));
  };
  if (request.headers["x-api-key"] !== KEY) return answer(401, { message: "Unauthorized" });
  if (path === "/api/sessions/default")
    return session ? answer(200, session) : answer(404, { message: "Session not found" });
  if (
    request.method === "POST" &&
    /^\/api\/sessions(\/default\/(start|restart|logout))?$/.test(path)
  ) {
    session = { status: path.endsWith("logout") ? "STOPPED" : "SCAN_QR_CODE" };
    return answer(201, session);
  }
  if (path === "/api/default/auth/qr")
    return session?.status === "SCAN_QR_CODE"
      ? answer(200, { mimetype: "image/png", data: "aGFsbw==" })
      : answer(422, { error: "Session status is not as expected" });
  if (path === "/api/contacts/check-exists")
    return answer(200, { numberExists: registered, chatId: registered ? "777@lid" : null });
  if (path === "/api/sendText") {
    if (sendReply.hang) return response.destroy();
    if (sendReply.status < 300) sent.push(JSON.parse(raw) as Sent);
    return answer(sendReply.status, sendReply.json);
  }
  return answer(404, {});
}).listen(0, "127.0.0.1");
await once(fake, "listening");
const fakeUrl = `http://127.0.0.1:${(fake.address() as AddressInfo).port}`;

const origin = "http://localhost:5173";
const server = createApp(origin).listen(0, "127.0.0.1");
await once(server, "listening");
const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
const VARS = [
  "WHATSAPP_URL",
  "WHATSAPP_API_KEY",
  "WHATSAPP_MODE",
  "WHATSAPP_TEST_NUMBERS",
  "DEMO_DATA",
];
const before = Object.fromEntries(VARS.map((name) => [name, process.env[name]]));
function restoreEnv() {
  for (const name of VARS)
    if (before[name] === undefined) delete process.env[name];
    else process.env[name] = before[name];
}
after(() => {
  restoreEnv();
  server.closeAllConnections();
  server.close();
  fake.closeAllConnections();
  fake.close();
});

let cookie = "";
async function request(path: string, method = "GET", body?: unknown, session = cookie) {
  return fetch(base + path, {
    method,
    headers: { origin, "content-type": "application/json", cookie: session },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}
async function ok(path: string, method = "GET", body?: unknown) {
  const response = await request(path, method, body);
  const data = await response.json();
  assert.equal(response.status, 200, `${method} ${path}: ${JSON.stringify(data)}`);
  return data;
}

const TEST_PHONE = "081200000001";
const OTHER_PHONE = "081200000002";
const CONNECTED = {
  status: "WORKING",
  me: { id: "999@lid", jid: "6281299999999:7@s.whatsapp.net", pushName: "Salon Uji" },
};

test("pesan WhatsApp otomatis untuk reservasi", async (t) => {
  await db.rateLimit.deleteMany();
  await db.appointment.deleteMany();
  await db.whatsappMessage.deleteMany();
  await db.whatsappSetting.update({
    where: { id: 1 },
    data: {
      sendConfirmed: true,
      sendCancelled: true,
      sendRescheduled: true,
      sendReminder: true,
      autoCancel: true,
      reminderTime: "10:00",
    },
  });
  const password = "password-admin-integration";
  const admin = {
    name: "Admin Uji",
    username: "admin-test",
    password: await hashPassword(password),
  };
  await db.admin.upsert({ where: { id: 1n }, create: { id: 1n, ...admin }, update: admin });
  const login = await request("/auth/login", "POST", { username: "admin-test", password });
  assert.equal(login.status, 200);
  cookie = login.headers.get("set-cookie")!.split(";")[0];

  const treatment = await db.treatment.create({
    data: {
      title: `Facial ${randomUUID()}`,
      active: true,
      priceType: "Fixed",
      prices: "[50000]",
    },
  });
  const day = wallTime().toISOString().slice(0, 10);
  const tomorrow = addDays(day, 1);
  /** Hari ini pukul sekian WIB, sebagai waktu "sekarang" untuk pekerja. */
  const at = (clock: string) => new Date(`${day}T${clock}:00+07:00`);

  async function book(patch: Record<string, unknown> = {}) {
    const row = await db.appointment.create({
      data: {
        customerName: "Nurul Aini",
        phoneNumber: TEST_PHONE,
        visitDate: dateValue(addDays(day, 3)),
        visitTime: "10:00",
        source: "FORM",
        status: "NEW",
        createdAt: new Date(wallTime().getTime() - 2 * 86_400_000),
        items: { create: [{ treatmentId: treatment.id }] },
        ...patch,
      },
    });
    return row.id.toString();
  }
  const status = (id: string, body: object) => ok(`/appointments/${id}/status`, "PATCH", body);
  const messages = (id: string) =>
    db.whatsappMessage.findMany({ where: { appointmentId: BigInt(id) }, orderBy: { id: "asc" } });
  /** Kosongkan antrean seperti pekerja, tanpa jeda. */
  async function drain(now = new Date()) {
    const steps: string[] = [];
    for (let i = 0; i < 20; i++) {
      const step = await sendNext(now);
      steps.push(step);
      if (step === "idle" || step === "waiting") break;
    }
    return steps;
  }

  await t.test("tanpa pengaturan server: fitur mati, reservasi tetap jalan", async () => {
    for (const name of VARS) delete process.env[name];
    assert.deepEqual(await ok("/whatsapp"), { enabled: false });
    assert.equal((await request("/whatsapp/connect", "POST", {})).status, 503);
    const id = await book();
    const saved = await status(id, { status: "CONFIRMED" });
    assert.equal(saved.whatsapp, null);
    assert.match(saved.whatsappText, /sudah kami konfirmasi/, "tombol manual tetap punya teks");
    assert.equal((await messages(id)).length, 0);
    assert.equal(await sendNext(), "idle");
  });

  process.env.WHATSAPP_URL = `${fakeUrl}/`;
  process.env.WHATSAPP_API_KEY = KEY;
  process.env.WHATSAPP_TEST_NUMBERS = `+62 812-0000-0001`;
  delete process.env.WHATSAPP_MODE;

  await t.test("semua endpoint wajib login", async () => {
    for (const [method, path] of [
      ["GET", "/whatsapp"],
      ["GET", "/whatsapp/qr"],
      ["GET", "/whatsapp/messages"],
      ["POST", "/whatsapp/connect"],
      ["POST", "/whatsapp/disconnect"],
      ["POST", "/whatsapp/test"],
      ["PATCH", "/whatsapp/settings"],
      ["POST", "/whatsapp/messages/1/retry"],
    ])
      assert.equal(
        (await request(path, method, method === "GET" ? undefined : {}, "")).status,
        401,
        `${method} ${path}`,
      );
  });

  await t.test("hubungkan, QR, login, lalu ganti nomor", async () => {
    const start = await ok("/whatsapp");
    assert.equal(start.state, "DISCONNECTED");
    assert.equal(start.mode, "test", "bawaan selalu mode uji");
    assert.equal(start.testNumberCount, 1);
    assert.equal((await ok("/whatsapp/qr")).image, null);
    assert.equal((await ok("/whatsapp/connect", "POST", {})).state, "SCAN");
    assert.equal((await ok("/whatsapp/qr")).image, "data:image/png;base64,aGFsbw==");
    session = CONNECTED;
    const on = await ok("/whatsapp");
    assert.equal(on.state, "CONNECTED");
    assert.equal(on.phone, "081299999999");
    assert.equal(on.name, "Salon Uji");
    assert.equal(JSON.stringify(on).includes(KEY), false);
    assert.equal((await ok("/whatsapp/disconnect", "POST", {})).state, "DISCONNECTED");
    assert.equal((await ok("/whatsapp/connect", "POST", {})).state, "SCAN");
    const actions = (await db.posAudit.findMany({ orderBy: { id: "desc" }, take: 3 })).map(
      (row) => row.action,
    );
    assert.deepEqual(actions, ["WHATSAPP_CONNECT", "WHATSAPP_DISCONNECT", "WHATSAPP_CONNECT"]);
    session = CONNECTED;
  });

  await t.test("konfirmasi, tolak, dan ubah jadwal masing-masing satu pesan", async () => {
    sent.length = 0;
    const id = await book();
    const saved = await status(id, { status: "CONFIRMED" });
    assert.equal(saved.whatsapp.kind, "CONFIRMED");
    assert.equal(saved.whatsapp.status, "PENDING");
    await status(id, { status: "CONFIRMED" });
    assert.equal((await messages(id)).length, 1, "mengulang konfirmasi tidak mengirim lagi");
    assert.deepEqual(await drain(), ["sent", "idle"]);
    assert.deepEqual(sent.at(-1), {
      session: "default",
      chatId: "777@lid",
      text: saved.whatsappText,
      linkPreview: false,
    });
    const detail = await ok(`/appointments/${id}`);
    assert.equal(detail.whatsapp.status, "SENT");

    const move = { date: addDays(day, 4), time: "13:00", staffId: null };
    const moved = await ok(`/appointments/${id}`, "PATCH", move);
    assert.equal(moved.whatsapp.kind, "RESCHEDULED");
    assert.match(moved.whatsappText, /dipindah dari .* pukul 10\.00 ke .* pukul 13\.00/);
    await ok(`/appointments/${id}`, "PATCH", move);
    assert.deepEqual(await drain(), ["sent", "idle"]);

    const rejected = await status(await book(), { status: "CANCELLED", reason: "Jadwal penuh" });
    assert.match(rejected.whatsappText, /belum bisa kami terima/);
    assert.deepEqual(await drain(), ["sent", "idle"]);
    const cancelled = await status(id, { status: "CANCELLED", reason: "Stylist berhalangan" });
    assert.match(cancelled.whatsappText, /terpaksa kami batalkan/);
    assert.deepEqual(await drain(), ["sent", "idle"]);
    assert.equal(sent.length, 4);
    assert.equal((await messages(id)).length, 3);
  });

  await t.test("tanpa centang kabari atau jenis dimatikan: tidak ada pesan", async () => {
    const quiet = await book();
    const saved = await status(quiet, {
      status: "CANCELLED",
      reason: "Pelanggan membatalkan",
      notify: false,
    });
    assert.equal(saved.whatsapp, null);
    const settings = {
      sendConfirmed: false,
      sendCancelled: true,
      sendRescheduled: true,
      sendReminder: true,
      autoCancel: true,
      reminderTime: "09:00",
    };
    const updated = await ok("/whatsapp/settings", "PATCH", settings);
    assert.deepEqual(updated.settings, settings);
    const muted = await book();
    assert.equal((await status(muted, { status: "CONFIRMED" })).whatsapp, null);
    assert.equal(
      (await request("/whatsapp/settings", "PATCH", { ...settings, reminderTime: "22:00" })).status,
      422,
    );
    await ok("/whatsapp/settings", "PATCH", {
      ...settings,
      sendConfirmed: true,
      reminderTime: "10:00",
    });
  });

  await t.test("batal sebelum terkirim: hanya pesan batal yang dikirim", async () => {
    sent.length = 0;
    const id = await book();
    await status(id, { status: "CONFIRMED" });
    await status(id, { status: "CANCELLED", reason: "Jadwal penuh" });
    assert.deepEqual(await drain(), ["dropped", "sent", "idle"]);
    assert.equal(sent.length, 1);
    assert.match(sent[0].text, /kami batalkan/);
    const [first] = await messages(id);
    assert.equal(first.status, "SKIPPED");
    assert.match(first.reason!, /Status/);
  });

  await t.test("mode uji tidak pernah mengirim ke nomor di luar daftar", async () => {
    sent.length = 0;
    const id = await book({ phoneNumber: OTHER_PHONE });
    const saved = await status(id, { status: "CONFIRMED" });
    assert.equal(saved.whatsapp.status, "SKIPPED");
    assert.match(saved.whatsapp.reason, /Mode uji/);
    assert.equal(
      (await request("/whatsapp/test", "POST", { phoneNumber: OTHER_PHONE })).status,
      422,
    );
    // Walau barisnya dipaksa masuk antrean, pekerja memeriksa ulang sebelum mengirim.
    await db.whatsappMessage.updateMany({
      where: { appointmentId: BigInt(id) },
      data: { status: "PENDING" },
    });
    assert.deepEqual(await drain(), ["dropped", "idle"]);
    process.env.WHATSAPP_MODE = "Live?";
    assert.equal((await ok("/whatsapp")).mode, "test", "hanya tulisan live yang diterima");
    const [row] = await messages(id);
    assert.equal((await request(`/whatsapp/messages/${row.id}/retry`, "POST", {})).status, 409);
    assert.equal(sent.length, 0);
    process.env.WHATSAPP_MODE = "live";
    delete process.env.DEMO_DATA;
    assert.equal((await ok("/whatsapp")).mode, "test", "data contoh tidak boleh live");
    process.env.DEMO_DATA = "false";
    await ok(`/whatsapp/messages/${row.id}/retry`, "POST", {});
    assert.deepEqual(await drain(), ["sent", "idle"]);
    assert.equal(sent.length, 1);
    delete process.env.WHATSAPP_MODE;
    delete process.env.DEMO_DATA;
  });

  await t.test("konfirmasi pelanggan dan batal otomatis", async (t) => {
    await db.appointment.deleteMany();
    await db.rateLimit.deleteMany();
    sent.length = 0;
    const visit = addDays(day, 3);
    const hours = (value: number) => new Date(at("12:00").getTime() + value * 3_600_000);
    /** Booking lewat formulir publik, dibuat pukul 12.00 hari ini. */
    async function online(time: string, phoneNumber = TEST_PHONE) {
      const receipt = await ok("/public/appointments", "POST", {
        customerName: "Nurul Aini",
        phoneNumber,
        date: visit,
        time,
        consent: true,
        items: [{ treatmentId: treatment.id.toString() }],
      });
      const id = BigInt(receipt.code.replace("RSV-", ""));
      const row = await db.appointment.update({
        where: { id },
        data: { createdAt: wallTime(at("12:00")) },
      });
      return { receipt, id: id.toString(), token: row.confirmToken! };
    }
    const link = (token: string) => `/public/appointment-confirmations/${token}`;
    const state = async (id: string) =>
      (await db.appointment.findUniqueOrThrow({ where: { id: BigInt(id) } })).status;
    /** Kirim antrean; waktu terkirim dicatat pukul 12.00. */
    const deliver = () => drain(at("12:00"));

    await t.test("pesan berisi tautan; membuka tautan saja tidak mengonfirmasi", async () => {
      const { receipt, id, token } = await online("09:00");
      assert.equal(receipt.confirmByWhatsapp, true);
      assert.equal(JSON.stringify(receipt).includes(token), false, "token hanya lewat WhatsApp");
      await deliver();
      assert.ok(sent.at(-1)!.text.includes(`/konfirmasi/${token}`));
      const page = await (await request(link(token), "GET", undefined, "")).json();
      assert.equal(page.confirmed, false);
      assert.equal(page.firstName, "Nurul");
      assert.equal(JSON.stringify(page).includes(TEST_PHONE), false);
      assert.equal((await ok(`/appointments/${id}`)).customerConfirmation, "PENDING");
      assert.equal((await ok(link(token), "POST", {})).confirmed, true);
      assert.equal((await ok(link(token), "POST", {})).confirmed, true, "dua kali aman");
      assert.equal((await ok(`/appointments/${id}`)).customerConfirmation, "CONFIRMED");
      assert.equal((await request(link("x".repeat(32)))).status, 404);
      assert.equal((await request(link("pendek"))).status, 422);
      const saved = await status(id, { status: "CONFIRMED" });
      assert.doesNotMatch(saved.whatsappText, /tautan/);
      await deliver();
      assert.equal(await cancelOverdue(hours(48)), 0, "dua pihak sudah konfirmasi");
      assert.equal(await state(id), "CONFIRMED");
    });

    await t.test("admin belum konfirmasi 24 jam: batal, dikabari, slot terbuka", async () => {
      const { id, token } = await online("10:00");
      await ok(link(token), "POST", {});
      await deliver();
      assert.equal(await cancelOverdue(hours(23.9)), 0);
      const results = await Promise.all([1, 2, 3].map(() => cancelOverdue(hours(24))));
      assert.equal(
        results.reduce((sum, value) => sum + value, 0),
        1,
        "sekali walau diproses bersamaan",
      );
      assert.equal(await state(id), "CANCELLED");
      assert.deepEqual(await drain(hours(24)), ["sent", "idle"]);
      assert.match(sent.at(-1)!.text, /belum sempat kami konfirmasi/);
      assert.equal((await request(link(token), "POST", {})).status, 409);
      await db.appointment.delete({ where: { id: BigInt(id) } });
      await online("10:00");
      await db.appointment.deleteMany();
    });

    await t.test("pelanggan belum konfirmasi 24 jam sejak tautan terkirim", async () => {
      const { id } = await online("11:00");
      await deliver();
      const saved = await status(id, { status: "CONFIRMED" });
      assert.match(saved.whatsappText, /\/konfirmasi\//);
      await deliver();
      assert.equal(await cancelOverdue(hours(23.9)), 0);
      assert.equal(await cancelOverdue(hours(24)), 1);
      assert.equal(await state(id), "CANCELLED");
      await drain(hours(24));
      assert.match(sent.at(-1)!.text, /belum ada konfirmasi dari Kakak/);
    });

    await t.test("tautan gagal terkirim: tidak batal, kasir bisa menandai sendiri", async () => {
      registered = false;
      const { id } = await online("12:00");
      await deliver();
      await status(id, { status: "CONFIRMED" });
      await deliver();
      registered = true;
      assert.equal(await cancelOverdue(hours(48)), 0);
      assert.equal((await ok(`/appointments/${id}`)).customerConfirmation, "PENDING");
      const path = `/appointments/${id}/customer-confirmation`;
      assert.equal((await request(path, "POST", {}, "")).status, 401);
      assert.equal((await ok(path, "POST", {})).customerConfirmation, "CONFIRMED");
      await db.appointment.deleteMany();
    });

    await t.test("jadwal 30 menit lagi, dan catatan kasir tidak ikut batal", async () => {
      const near = await book({
        visitDate: dateValue(visit),
        visitTime: "15:00",
        createdAt: wallTime(at("12:00")),
      });
      const staff = await book({ status: "CONFIRMED", source: "PHONE", visitTime: "16:00" });
      const before = new Date(`${visit}T14:29:00+07:00`);
      await db.appointment.update({
        where: { id: BigInt(near) },
        data: { createdAt: new Date(`${visit}T14:00:00Z`) },
      });
      assert.equal(await cancelOverdue(before), 0);
      assert.equal(await cancelOverdue(new Date(`${visit}T14:30:00+07:00`)), 1);
      assert.equal(await state(near), "CANCELLED");
      assert.equal(await state(staff), "CONFIRMED");
      await db.appointment.deleteMany();
    });

    await t.test("tidak ada yang batal diam-diam", async () => {
      const { id } = await online("13:00");
      await deliver();
      session = { status: "SCAN_QR_CODE" };
      assert.equal(await cancelOverdue(hours(30)), 0, "nomor belum login");
      session = CONNECTED;
      const setting = (data: object) => db.whatsappSetting.update({ where: { id: 1 }, data });
      await setting({ autoCancel: false });
      assert.equal(await cancelOverdue(hours(30)), 0, "dimatikan");
      assert.equal((await online("14:00")).receipt.confirmByWhatsapp, false);
      await setting({ autoCancel: true, sendCancelled: false });
      assert.equal(await cancelOverdue(hours(30)), 0, "pesan batal dimatikan");
      await setting({ sendCancelled: true });
      await db.appointment.updateMany({ data: { phoneNumber: OTHER_PHONE } });
      assert.equal(await cancelOverdue(hours(30)), 0, "di luar nomor uji");
      await db.appointment.updateMany({ data: { phoneNumber: TEST_PHONE } });
      // Kasir mengonfirmasi bersamaan dengan batal otomatis: hasilnya salah satu, tidak campur.
      const [response] = await Promise.all([
        request(`/appointments/${id}/status`, "PATCH", { status: "CONFIRMED" }),
        cancelOverdue(hours(23)),
      ]);
      assert.equal(response.status, 200);
      assert.equal(await state(id), "CONFIRMED");
      await db.appointment.deleteMany();
    });
  });

  await t.test("pengingat H-1 sekali, hanya yang Dikonfirmasi besok", async () => {
    await db.appointment.deleteMany();
    sent.length = 0;
    const visit = { visitDate: dateValue(tomorrow) };
    const due = await book({ ...visit, status: "CONFIRMED" });
    const unconfirmed = await book({ ...visit, visitTime: "11:00" });
    const later = await book({ status: "CONFIRMED" });
    const fresh = await book({
      ...visit,
      visitTime: "12:00",
      status: "CONFIRMED",
      createdAt: wallTime(),
    });
    const greeted = await book({ ...visit, visitTime: "13:00" });
    await status(greeted, { status: "CONFIRMED" });
    assert.equal(await queueReminders(at("09:30")), 0, "belum jamnya");
    assert.equal(await queueReminders(at("20:30")), 0, "sudah malam");
    // Beberapa proses backend bersamaan, lalu pemeriksaan berikutnya: tetap satu pengingat.
    await Promise.all(Array.from({ length: 4 }, () => queueReminders(at("10:30"))));
    await queueReminders(at("10:31"));
    assert.deepEqual(
      (await messages(due)).map((row) => row.kind),
      ["REMINDER"],
    );
    for (const id of [unconfirmed, later, fresh]) assert.equal((await messages(id)).length, 0);
    assert.deepEqual(
      (await messages(greeted)).map((row) => row.kind),
      ["CONFIRMED"],
    );
    // Konfirmasi yang ditunggu pelanggan didahulukan, pengingat menyusul.
    assert.equal(await sendNext(at("10:32"), false), "sent");
    assert.match(sent[0].text, /konfirmasi/);
    assert.equal(await sendNext(at("10:32"), false), "idle");
    assert.deepEqual(await drain(at("10:33")), ["sent", "idle"]);
    assert.match(sent[1].text, /mengingatkan .* besok/);
    await queueReminders(at("11:30"));
    assert.equal(await sendNext(at("11:31")), "idle", "tidak dikirim dua kali");
  });

  await t.test("gateway belum siap: menunggu, dan yang terlalu lama dilewati", async () => {
    await db.appointment.deleteMany();
    sent.length = 0;
    const id = await book();
    session = { status: "SCAN_QR_CODE" };
    await status(id, { status: "CONFIRMED" });
    assert.equal(await sendNext(), "waiting");
    process.env.WHATSAPP_URL = "http://127.0.0.1:9";
    assert.equal((await ok("/whatsapp")).state, "UNREACHABLE");
    assert.equal((await request("/whatsapp/connect", "POST", {})).status, 502);
    assert.equal(await sendNext(), "waiting");
    assert.equal((await messages(id))[0].status, "PENDING");
    process.env.WHATSAPP_URL = fakeUrl;
    session = CONNECTED;
    assert.equal(await sendNext(new Date(Date.now() + 13 * 3_600_000)), "dropped");
    assert.match((await messages(id))[0].reason!, /12 jam/);
    assert.equal(sent.length, 0);
  });

  await t.test("nomor tak terdaftar, ditolak, dan koneksi putus tidak dikirim ulang", async () => {
    sent.length = 0;
    const attempt = async () => {
      const id = await book();
      await status(id, { status: "CONFIRMED" });
      assert.deepEqual(await drain(), ["failed", "idle"]);
      const [row] = await messages(id);
      assert.equal(row.status, "FAILED");
      return { id, row };
    };
    registered = false;
    assert.match((await attempt()).row.reason!, /tidak terdaftar/);
    registered = true;
    sendReply = { status: 500, json: { message: "boom" } };
    assert.match((await attempt()).row.reason!, /Ditolak/);
    sendReply = { status: 0, hang: true };
    const { id, row } = await attempt();
    assert.match(row.reason!, /Tidak ada kepastian/);
    assert.equal(
      (await ok(`/appointments/${id}`)).status,
      "CONFIRMED",
      "reservasi tetap tersimpan",
    );
    sendReply = { status: 201, json: {} };
    await ok(`/whatsapp/messages/${row.id}/retry`, "POST", {});
    assert.equal((await request(`/whatsapp/messages/${row.id}/retry`, "POST", {})).status, 409);
    assert.deepEqual(await drain(), ["sent", "idle"]);
    assert.equal(sent.length, 1);
  });

  await t.test(
    "proses mati di tengah kirim: ditandai tidak pasti, bukan dikirim lagi",
    async () => {
      sent.length = 0;
      const id = await book();
      await status(id, { status: "CONFIRMED" });
      await db.whatsappMessage.updateMany({
        where: { appointmentId: BigInt(id) },
        data: { status: "SENDING", queuedAt: new Date(wallTime().getTime() - 5 * 60_000) },
      });
      assert.equal(await sendNext(), "idle");
      assert.equal((await messages(id))[0].status, "FAILED");
      assert.equal(sent.length, 0);
    },
  );

  await t.test("WhatsApp membatasi nomor: antrean berhenti dan admin diberi tahu", async () => {
    sent.length = 0;
    const first = await book();
    const second = await book();
    await status(first, { status: "CONFIRMED" });
    await status(second, { status: "CONFIRMED" });
    sendReply = { status: 500, json: { message: "server returned error 463" } };
    assert.deepEqual(await drain(), ["failed", "waiting"]);
    assert.match((await messages(first))[0].reason!, /membatasi nomor/);
    assert.equal((await messages(second))[0].status, "PENDING");
    assert.deepEqual((await ok("/whatsapp")).restriction, { until: null });
    sendReply = { status: 201, json: {} };
    // Ganti nomor menghapus catatan pembatasan nomor lama.
    await ok("/whatsapp/disconnect", "POST", {});
    const ends = Math.floor(Date.now() / 1000) + 3600;
    session = {
      ...CONNECTED,
      me: { ...CONNECTED.me, reachoutTimelock: { isActive: true, timeEnforcementEnds: ends } },
    };
    assert.match((await ok("/whatsapp")).restriction.until, /\+07:00$/);
    assert.equal(await sendNext(), "waiting");
    session = CONNECTED;
    assert.deepEqual(await drain(), ["sent", "idle"]);
  });

  await t.test("pesan uji dan riwayat", async () => {
    sent.length = 0;
    const row = await ok("/whatsapp/test", "POST", { phoneNumber: "+62 812 0000 0001" });
    assert.equal(row.kind, "TEST");
    assert.deepEqual(await drain(), ["sent", "idle"]);
    assert.match(sent[0].text, /Pesan uji/);
    const history = await ok("/whatsapp/messages?limit=5");
    assert.equal(history.data[0].kind, "TEST");
    assert.equal(history.data[0].customerName, null);
    assert.ok(history.total >= 5);
    const failed = await ok("/whatsapp/messages?status=FAILED");
    assert.ok(failed.data.every((item: { status: string }) => item.status === "FAILED"));
    assert.equal((await request("/whatsapp/messages?status=SENDING")).status, 422);
    const overview = await ok("/whatsapp");
    assert.equal(overview.counts.pending, 0);
    assert.ok(overview.counts.sentToday > 0);
  });

  await db.appointment.deleteMany();
  await db.whatsappMessage.deleteMany();
  await db.treatment.update({ where: { id: treatment.id }, data: { active: false } });
  await db.rateLimit.deleteMany();
  restoreEnv();
});
