import { test } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { z } from "zod";
import { input, response } from "../src/server/http";
import { DomainError } from "../src/lib/rules";

const schema = z.object({ name: z.string().min(2) });
function request(body: string, origin = "http://localhost:3000", contentType = "application/json") {
  return new NextRequest("http://localhost:3000/api/customers", {
    method: "POST",
    body,
    headers: { origin, "content-type": contentType },
  });
}

test("HTTP input rejects foreign origins, malformed JSON and oversized bodies", async () => {
  process.env.AUTH_URL = "http://localhost:3000";
  await assert.rejects(() => input(request('{"name":"Uji"}', "https://other.example"), schema), {
    status: 403,
  });
  await assert.rejects(
    () => input(request('{"name":"Uji"}', "http://localhost:3000", "text/plain"), schema),
    { status: 415 },
  );
  await assert.rejects(() => input(request("{"), schema), { status: 400 });
  await assert.rejects(() => input(request(JSON.stringify({ name: "a".repeat(20001) })), schema), {
    status: 413,
  });
  assert.deepEqual(await input(request('{"name":"Uji"}'), schema), { name: "Uji" });
});

test("HTTP boundary translates domain and validation failures without leaking internals", async () => {
  const forbidden = await response(async () => {
    throw new DomainError("Akses ditolak.", 403);
  });
  assert.equal(forbidden.status, 403);
  assert.deepEqual(await forbidden.json(), { message: "Akses ditolak." });
  const invalid = await response(async () => schema.parse({ name: "" }));
  assert.equal(invalid.status, 422);
  const success = await response(async () => ({ saved: true }));
  assert.equal(success.headers.get("cache-control"), "no-store");
});
