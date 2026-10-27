import "dotenv/config";
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createHash, randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import { createApp } from "../../src/app.js";
import { db } from "../../src/db.js";
import { hashPassword } from "../../src/lib/password.js";

after(() => db.$disconnect());

test("Express login persists opaque sessions, enforces roles, expiry, deactivation and logout", async () => {
  assert.ok(
    new URL(process.env.DATABASE_URL ?? "postgresql://localhost/missing").pathname.endsWith(
      "_test",
    ),
    "Gunakan database berakhiran _test.",
  );
  const email = `${randomUUID()}@example.com`;
  const password = "password-untuk-pengujian";
  const user = await db.user.create({
    data: { name: "Uji Sesi", email, passwordHash: await hashPassword(password) },
  });
  const origin = "http://localhost:5173";
  const server = createApp(origin).listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
  const post = (path: string, body: unknown, cookie = "") =>
    fetch(`${base}${path}`, {
      method: "POST",
      headers: { origin, "content-type": "application/json", cookie },
      body: JSON.stringify(body),
    });
  const get = (path: string, cookie: string) => fetch(`${base}${path}`, { headers: { cookie } });
  try {
    assert.equal((await post("/auth/login", { email, password: "incorrect" })).status, 401);
    const signedIn = await post("/auth/login", { email, password });
    assert.equal(signedIn.status, 200);
    const setCookie = signedIn.headers.get("set-cookie")!;
    assert.match(setCookie, /HttpOnly/);
    assert.match(setCookie, /SameSite=Lax/i);
    const cookie = setCookie.split(";")[0];
    const tokenHash = createHash("sha256").update(cookie.split("=")[1]).digest("hex");
    const session = await db.authSession.findUniqueOrThrow({ where: { tokenHash } });
    assert.equal(session.userId, user.id);
    assert.notEqual(session.tokenHash, cookie.split("=")[1]);
    assert.equal((await get("/me", cookie)).status, 200);
    assert.equal((await get("/reports", cookie)).status, 403);
    assert.equal((await get("/me", `${cookie}x`)).status, 401);
    await db.user.update({ where: { id: user.id }, data: { active: false } });
    assert.equal((await get("/me", cookie)).status, 401);
    await db.user.update({ where: { id: user.id }, data: { active: true } });
    await db.authSession.update({ where: { tokenHash }, data: { expiresAt: new Date(0) } });
    assert.equal((await get("/me", cookie)).status, 401);
    const again = await post("/auth/login", { email, password });
    const newCookie = again.headers.get("set-cookie")!.split(";")[0];
    assert.equal((await post("/auth/logout", {}, newCookie)).status, 200);
    assert.equal((await get("/me", newCookie)).status, 401);
    assert.equal(await db.authSession.count({ where: { userId: user.id } }), 0);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
