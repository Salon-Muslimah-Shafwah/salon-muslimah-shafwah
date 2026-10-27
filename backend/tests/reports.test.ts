import { test } from "node:test";
import assert from "node:assert/strict";
import { report } from "../src/services/reports";
import { DomainError } from "../src/lib/rules";

test("financial reports reject non-owner roles before querying customer transactions", async () => {
  for (const role of ["ADMIN", "CASHIER", "STAFF", "THERAPIST", "CUSTOMER"]) {
    await assert.rejects(
      report({ id: "unauthorized", role }),
      (error: unknown) => error instanceof DomainError && error.status === 403,
    );
  }
});
