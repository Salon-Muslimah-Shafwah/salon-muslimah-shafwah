import { after, test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import express from "express";
import { z } from "zod";
import { createApp } from "../src/app.js";
import { errors, input, jsonBody, route, security } from "../src/http.js";
import { DomainError } from "../src/lib/rules.js";

const origin = "http://localhost:5173";
const adminOrigin = "https://kasir.example";
const localAdminOrigin = "http://localhost:8088";
const boundary = express();
boundary.use(security(origin, adminOrigin, localAdminOrigin), jsonBody);
boundary.post(
  "/input",
  route((request) => input(request, z.object({ name: z.string().min(2) }))),
);
boundary.get(
  "/domain",
  route(() => {
    throw new DomainError("Akses ditolak.", 403);
  }),
);
boundary.get(
  "/broken",
  route(() => {
    throw new Error("internal-secret");
  }),
);
boundary.use(errors);
const boundaryServer = boundary.listen(0, "127.0.0.1");
const appServer = createApp(origin).listen(0, "127.0.0.1");
await Promise.all([once(boundaryServer, "listening"), once(appServer, "listening")]);
const base = `http://127.0.0.1:${(boundaryServer.address() as AddressInfo).port}`;
const api = `http://127.0.0.1:${(appServer.address() as AddressInfo).port}`;
after(() =>
  Promise.all(
    [boundaryServer, appServer].map(
      (server) =>
        new Promise<void>((resolve, reject) => {
          server.closeAllConnections();
          server.close((error) => (error ? reject(error) : resolve()));
        }),
    ),
  ),
);

test("Express enforces origin, content type, body limits and Zod validation", async () => {
  const post = (body: string, requestOrigin = origin, contentType = "application/json") =>
    fetch(`${base}/input`, {
      method: "POST",
      body,
      headers: { origin: requestOrigin, "content-type": contentType },
    });
  assert.equal((await post('{"name":"Uji"}', "https://other.example")).status, 403);
  assert.equal((await post('{"name":"Uji"}', origin, "text/plain")).status, 415);
  assert.equal((await post("{")).status, 400);
  assert.equal((await post(JSON.stringify({ name: "a".repeat(20001) }))).status, 413);
  assert.equal((await post('{"name":""}')).status, 422);
  const saved = await post('{"name":"Uji"}');
  assert.equal(saved.status, 200);
  assert.deepEqual(await saved.json(), { name: "Uji" });
  assert.equal(saved.headers.get("cache-control"), "no-store");
});

test("the remote kasir and SSH tunnel origins can both submit JSON", async () => {
  for (const origin of [adminOrigin, localAdminOrigin]) {
    const response = await fetch(`${base}/input`, {
      method: "POST",
      body: '{"name":"Uji"}',
      headers: { origin, "content-type": "application/json" },
    });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("access-control-allow-origin"), origin);
  }
});

test("CORS permits credentials only for configured application origins", async () => {
  const allowed = await fetch(`${api}/api/v1/me`, { method: "OPTIONS", headers: { origin } });
  assert.equal(allowed.status, 204);
  assert.equal(allowed.headers.get("access-control-allow-origin"), origin);
  assert.equal(allowed.headers.get("access-control-allow-credentials"), "true");
  const denied = await fetch(`${api}/healthz`, { headers: { origin: "https://other.example" } });
  assert.equal(denied.headers.get("access-control-allow-origin"), null);
  assert.equal(
    (
      await fetch(`${api}/api/v1/me`, {
        method: "OPTIONS",
        headers: { origin: "https://other.example" },
      })
    ).status,
    403,
  );
});

test("OpenAPI and Swagger UI are served by Express", async () => {
  const spec = await fetch(`${api}/openapi.json`);
  assert.equal(spec.status, 200);
  assert.equal((await spec.json()).openapi, "3.1.0");
  const docs = await fetch(`${api}/docs/`);
  assert.equal(docs.status, 200);
  assert.match(await docs.text(), /swagger-ui/);
  assert.equal((await fetch(`${api}/docs/swagger-ui-bundle.js`)).status, 200);
});

test("all protected Express resources require a session", async () => {
  for (const path of [
    "me",
    "catalog",
    "customers",
    "customers/unknown",
    "customers/unknown/treatments",
    "sales",
    "sales/unknown",
    "staff",
    "finance",
    "payroll",
    "packages",
    "voucher-templates",
    "audit",
    "reports",
    "export",
  ]) {
    const response = await fetch(`${api}/api/v1/${path}`);
    assert.equal(response.status, 401, path);
  }
  for (const [method, path] of [
    ["POST", "sales"],
    ["POST", "customers"],
    ["PATCH", "customers/unknown"],
    ["PATCH", "me"],
    ["POST", "services"],
    ["PATCH", "services/unknown"],
    ["POST", "finance/expenses"],
    ["POST", "payroll"],
    ["POST", "vouchers"],
    ["POST", "staff"],
    ["PATCH", "staff/unknown"],
  ]) {
    const response = await fetch(`${api}/api/v1/${path}`, {
      method,
      body: "{}",
      headers: { origin, "content-type": "application/json" },
    });
    assert.equal(response.status, 401, `${method} ${path}`);
  }
  assert.deepEqual(await (await fetch(`${api}/api/v1/auth/session`)).json(), { user: null });
  assert.equal((await fetch(`${api}/api/v1/missing`)).status, 404);
});

test("HTTP errors preserve domain messages and conceal unexpected error details", async () => {
  const forbidden = await fetch(`${base}/domain`);
  assert.equal(forbidden.status, 403);
  assert.deepEqual(await forbidden.json(), { message: "Akses ditolak." });
  const broken = await fetch(`${base}/broken`);
  assert.equal(broken.status, 500);
  assert.doesNotMatch(await broken.text(), /internal-secret/);
});
