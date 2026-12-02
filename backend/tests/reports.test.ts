import { test } from "node:test";
import assert from "node:assert/strict";
import { commissions, report } from "../src/services/reports.js";
import { commissionFiltersSchema, periodSchema } from "../src/lib/validation.js";
import type { Actor } from "../src/lib/rules.js";

test("laporan menolak akses tanpa admin sebelum membaca database", async () => {
  await assert.rejects(() => report(null as unknown as Actor, {}), { status: 401 });
});
test("filter laporan menolak tanggal tidak valid dan rentang terbalik", () => {
  assert.equal(periodSchema.safeParse({ from: "2026-04-02", to: "2026-04-01" }).success, false);
  assert.equal(periodSchema.safeParse({ from: "2026-02-29" }).success, false);
  assert.deepEqual(periodSchema.parse({ from: "2026-04-01", to: "2026-05-16" }), {
    from: "2026-04-01",
    to: "2026-05-16",
  });
});
test("rekap komisi menolak akses tanpa admin dan staffId tidak valid", async () => {
  await assert.rejects(() => commissions(null as unknown as Actor, {}), { status: 401 });
  assert.equal(commissionFiltersSchema.safeParse({ staffId: "0" }).success, false);
  assert.equal(commissionFiltersSchema.safeParse({ staffId: "abc" }).success, false);
  assert.equal(
    commissionFiltersSchema.safeParse({ from: "2026-10-31", to: "2026-10-01" }).success,
    false,
  );
  assert.deepEqual(commissionFiltersSchema.parse({ from: "2026-10-01", staffId: "2" }), {
    from: "2026-10-01",
    staffId: "2",
  });
});
