import { after, test } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { once } from "node:events";
import { createServer, type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";
import { createApp } from "../../src/app.js";
import { db } from "../../src/db.js";
import { hashPassword } from "../../src/lib/password.js";

// Tes ini menulis akun admin uji, jadi hanya boleh berjalan di database tes.
assert.ok(
  new URL(process.env.DATABASE_URL ?? "postgresql://localhost/missing").pathname.endsWith("_test"),
  "Gunakan database terpisah dengan nama berakhiran _test.",
);

// Chatbot palsu meniru kontrak `POST /api/chat` repo chatbot-salon.
type Seen = { auth?: string; body: unknown };
const seen: Seen[] = [];
let reply: (body: { message: string }) => {
  status: number;
  json?: unknown;
  delayMs?: number;
} = () => ({
  status: 200,
  json: { answer: "ok", sources: [], has_context: true },
});
const fake = createServer(async (request: IncomingMessage, response) => {
  let raw = "";
  for await (const chunk of request) raw += chunk;
  const body = JSON.parse(raw || "{}") as { message: string };
  seen.push({ auth: request.headers.authorization, body });
  const { status, json, delayMs } = reply(body);
  if (delayMs) await new Promise((resolve) => setTimeout(resolve, delayMs));
  if (response.destroyed) return;
  response.writeHead(status, { "content-type": "application/json" });
  response.end(json === undefined ? "" : JSON.stringify(json));
}).listen(0, "127.0.0.1");
await once(fake, "listening");
const fakeUrl = `http://127.0.0.1:${(fake.address() as AddressInfo).port}`;

const origin = "http://localhost:5173";
const server = createApp(origin).listen(0, "127.0.0.1");
await once(server, "listening");
const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
const env = { ...process.env };

after(async () => {
  process.env = env;
  server.close();
  fake.close();
});

function ask(body: unknown) {
  return fetch(`${base}/public/chat`, {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

test("chat publik diteruskan ke chatbot tanpa membocorkan token", async (t) => {
  // Hitungan rate limit dari run sebelumnya dibersihkan supaya tes bisa diulang.
  const keys = ["chat:127.0.0.1", "chat:::ffff:127.0.0.1"].map((id) =>
    createHash("sha256").update(id).digest("hex"),
  );
  await db.$executeRaw`DELETE FROM "RateLimit" WHERE "key" = ANY(${keys})`;

  await t.test("nonaktif bila URL/token belum diatur", async () => {
    delete process.env.CHATBOT_URL;
    delete process.env.CHATBOT_TOKEN;
    const status = await fetch(`${base}/public/chat`);
    assert.deepEqual(await status.json(), { enabled: false });
    const response = await ask({ message: "Jam buka?" });
    assert.equal(response.status, 503);
    assert.equal(seen.length, 0);
  });

  process.env.CHATBOT_URL = `${fakeUrl}/`;
  process.env.CHATBOT_TOKEN = "rahasia-tes";
  process.env.CHATBOT_TIMEOUT_MS = "300";

  await t.test("pesan dan token diteruskan, jawaban diringkas", async () => {
    assert.deepEqual(await (await fetch(`${base}/public/chat`)).json(), { enabled: true });
    reply = () => ({
      status: 200,
      json: { answer: "  Buka jam 09.00–16.00.  ", sources: [{ id: "x" }], has_context: true },
    });
    const sessionId = randomUUID();
    const response = await ask({ message: "  Jam buka?  ", sessionId });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.deepEqual(body, { answer: "Buka jam 09.00–16.00.", reservation: false });
    assert.equal(JSON.stringify(body).includes("rahasia"), false);
    assert.deepEqual(seen.at(-1), {
      auth: "Bearer rahasia-tes",
      body: { message: "Jam buka?", session_id: `public:${sessionId}` },
    });
  });

  await t.test("tawaran form reservasi menjadi reservation: true", async () => {
    reply = () => ({
      status: 200,
      json: {
        answer: "Silakan isi form reservasi.",
        sources: [],
        has_context: true,
        action: { type: "reservation_form", whatsapp_url: "https://wa.me/0", fields: [] },
      },
    });
    const body = await (await ask({ message: "mau booking facial" })).json();
    assert.deepEqual(body, { answer: "Silakan isi form reservasi.", reservation: true });
  });

  await t.test("chatbot error, jawaban rusak, atau timeout → 502", async () => {
    reply = () => ({ status: 500, json: { detail: "boom" } });
    assert.equal((await ask({ message: "halo" })).status, 502);
    reply = () => ({ status: 200, json: { sources: [] } });
    assert.equal((await ask({ message: "halo" })).status, 502);
    reply = () => ({ status: 200, json: { answer: "telat" }, delayMs: 1000 });
    const slow = await ask({ message: "halo" });
    assert.equal(slow.status, 502);
    assert.match((await slow.json()).message, /tidak bisa dihubungi/);
  });

  await t.test("validasi pesan dan Origin", async () => {
    const before = seen.length;
    assert.equal((await ask({ message: "   " })).status, 422);
    assert.equal((await ask({ message: "x".repeat(1001) })).status, 422);
    assert.equal((await ask({ message: "halo", extra: 1 })).status, 422);
    const noOrigin = await fetch(`${base}/public/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ message: "halo" }),
    });
    assert.equal(noOrigin.status, 403);
    assert.equal(seen.length, before);
  });
});

test("kasir bertanya lewat /chat dengan login dan kuota sendiri", async (t) => {
  const hash = (id: string) => createHash("sha256").update(id).digest("hex");
  const publicKeys = ["chat:127.0.0.1", "chat:::ffff:127.0.0.1"].map(hash);
  const staffKey = hash("chat-admin:1");
  await db.rateLimit.deleteMany();
  const password = "password-admin-integration";
  const admin = {
    name: "Admin Uji",
    username: "admin-test",
    password: await hashPassword(password),
  };
  await db.admin.upsert({ where: { id: 1n }, create: { id: 1n, ...admin }, update: admin });
  const login = await fetch(`${base}/auth/login`, {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: JSON.stringify({ username: "admin-test", password }),
  });
  assert.equal(login.status, 200);
  const cookie = login.headers.get("set-cookie")!.split(";")[0];

  process.env.CHATBOT_URL = fakeUrl;
  process.env.CHATBOT_TOKEN = "rahasia-tes";
  process.env.CHATBOT_TIMEOUT_MS = "300";
  function askStaff(body: unknown, session = cookie) {
    return fetch(`${base}/chat`, {
      method: "POST",
      headers: { origin, "content-type": "application/json", cookie: session },
      body: JSON.stringify(body),
    });
  }

  await t.test("tanpa login ditolak dan tidak sampai ke chatbot", async () => {
    const before = seen.length;
    assert.equal((await askStaff({ message: "Harga facial?" }, "")).status, 401);
    assert.equal(seen.length, before);
  });

  await t.test("dengan login mendapat jawaban tanpa memakai kuota publik", async () => {
    reply = () => ({ status: 200, json: { answer: "Rp95.000", sources: [], has_context: true } });
    const sessionId = randomUUID();
    const response = await askStaff({ message: " Harga facial? ", sessionId });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { answer: "Rp95.000", reservation: false });
    assert.deepEqual(seen.at(-1), {
      auth: "Bearer rahasia-tes",
      body: { message: "Harga facial?", session_id: `staff:${sessionId}` },
    });
    assert.equal(await db.rateLimit.count({ where: { key: { in: publicKeys } } }), 0);
    assert.equal((await askStaff({ message: "  " })).status, 422);
  });

  await t.test("galat untuk kasir tidak menyuruh mengisi formulir pelanggan", async () => {
    reply = () => ({ status: 500, json: { detail: "boom" } });
    const response = await askStaff({ message: "halo" });
    assert.equal(response.status, 502);
    const { message } = await response.json();
    assert.match(message, /Menu & Harga/);
    assert.doesNotMatch(message, /formulir/);
  });

  await t.test("pesan ke-61 dalam 15 menit ditolak, kuota publik tetap utuh", async () => {
    reply = () => ({ status: 200, json: { answer: "ok" } });
    await db.rateLimit.update({ where: { key: staffKey }, data: { count: 59 } });
    assert.equal((await askStaff({ message: "ke-60" })).status, 200);
    assert.equal((await askStaff({ message: "ke-61" })).status, 429);
    assert.equal((await ask({ message: "halo" })).status, 200);
  });

  await t.test("total chat publik dibatasi 500 sehari, kasir tetap bisa bertanya", async () => {
    await db.rateLimit.deleteMany();
    assert.equal((await ask({ message: "halo" })).status, 200);
    await db.rateLimit.update({ where: { key: hash("chat-public-total") }, data: { count: 499 } });
    assert.equal((await ask({ message: "ke-500" })).status, 200);
    const before = seen.length;
    const full = await ask({ message: "ke-501" });
    assert.equal(full.status, 429);
    assert.match((await full.json()).message, /WhatsApp salon/);
    assert.equal(seen.length, before);
    assert.equal((await askStaff({ message: "halo" })).status, 200);
  });

  await db.rateLimit.deleteMany();
});
