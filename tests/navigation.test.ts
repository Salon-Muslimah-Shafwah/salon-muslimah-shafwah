import { test } from "node:test";
import assert from "node:assert/strict";
import { safeReturnTo } from "../src/lib/navigation";
import { uniqueSlotTimes } from "../src/features/reservations/slots";

test("login continuation preserves a selected treatment and rejects foreign redirects", () => {
  assert.equal(safeReturnTo("/reservasi?serviceId=facial"), "/reservasi?serviceId=facial");
  assert.equal(safeReturnTo("/akun?reservasi=berhasil"), "/akun?reservasi=berhasil");
  for (const value of [
    undefined,
    "",
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/admin",
    "/reservasi/../admin",
    "javascript:alert(1)",
  ]) {
    assert.equal(safeReturnTo(value), "/akun");
  }
});

test("booking displays each start time once while keeping server ordering", () => {
  const early = { startsAt: "2026-10-21T02:00:00Z", time: "09:00", staffId: "a", staffName: "A" };
  const later = { ...early, startsAt: "2026-10-21T02:30:00Z", time: "09:30" };
  assert.deepEqual(uniqueSlotTimes([early, later, { ...early, staffId: "b", staffName: "B" }]), [
    { startsAt: early.startsAt, time: early.time },
    { startsAt: later.startsAt, time: later.time },
  ]);
  assert.deepEqual(uniqueSlotTimes([]), []);
});
