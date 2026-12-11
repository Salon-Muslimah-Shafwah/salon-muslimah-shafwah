import { test } from "node:test";
import assert from "node:assert/strict";
import {
  anniversaryIn,
  birthDateLockedUntil,
  immediateCycle,
  planBirthdayVoucher,
  voucherCycle,
} from "../src/lib/birthday-rules.js";

const none = new Set<number>();
const wall = (iso: string) => new Date(`${iso}Z`);

test("29 Februari diperingati 28 Februari di tahun biasa", () => {
  assert.equal(anniversaryIn("2000-02-29", 2027), "2027-02-28");
  assert.equal(anniversaryIn("2000-02-29", 2028), "2028-02-29");
});

test("masa voucher: hari ultah sampai +29 hari, sekali per siklus", () => {
  const member = { birthDate: "1990-08-10", memberSince: "2026-05-02" };
  assert.deepEqual(planBirthdayVoucher(member, "2026-08-09", 30, none), {
    basis: "birthday",
    window: null,
    next: "2026-08-10",
  });
  assert.deepEqual(planBirthdayVoucher(member, "2026-09-08", 30, none).window, {
    cycle: 2026,
    start: "2026-08-10",
    end: "2026-09-08",
  });
  assert.equal(planBirthdayVoucher(member, "2026-09-09", 30, none).window, null);
  const taken = planBirthdayVoucher(member, "2026-08-20", 30, new Set([2026]));
  assert.equal(taken.window, null);
  assert.equal(taken.next, "2027-08-10");
  // Masa voucher yang melewati tahun baru tetap milik siklus tahun ultahnya.
  const december = { birthDate: "1995-12-20", memberSince: "2026-01-01" };
  assert.equal(planBirthdayVoucher(december, "2027-01-05", 30, none).window?.cycle, 2026);
});

test("bukan member tidak punya masa voucher", () => {
  const plan = planBirthdayVoucher(
    { birthDate: "1990-08-10", memberSince: null },
    "2026-08-10",
    30,
    none,
  );
  assert.deepEqual(plan, { basis: null, window: null, next: null });
});

test("tanpa tanggal lahir: ulang tahun keanggotaan, mulai tahun kedua", () => {
  const member = { birthDate: null, memberSince: "2026-05-15" };
  const first = planBirthdayVoucher(member, "2026-05-20", 30, none);
  assert.equal(first.window, null);
  assert.equal(first.next, "2027-05-15");
  assert.equal(first.basis, "anniversary");
  assert.equal(planBirthdayVoucher(member, "2027-05-15", 30, none).window?.start, "2027-05-15");
});

test("tanggal lahir baru diisi: langsung terbit hanya bila ultah tahun ini sudah lewat", () => {
  const filled = (birthDate: string) => ({ birthDate, memberSince: "2026-05-15" });
  assert.equal(immediateCycle(filled("1990-03-01"), "2026-07-10", none), 2026);
  assert.equal(immediateCycle(filled("1990-07-10"), "2026-07-10", none), 2026);
  assert.equal(immediateCycle(filled("1990-08-10"), "2026-07-10", none), null);
  assert.equal(immediateCycle(filled("1990-03-01"), "2026-07-10", new Set([2026])), null);
  assert.equal(
    immediateCycle({ birthDate: "1990-03-01", memberSince: null }, "2026-07-10", none),
    null,
  );
});

test("siklus voucher dari awal masa berlaku; voucher lama dari tanggal terbit", () => {
  const start = wall("2026-12-20T00:00:00");
  assert.equal(
    voucherCycle({
      assignedAt: wall("2027-01-05T10:00:00"),
      expiresAt: new Date(start.getTime() + 30 * 86_400_000),
      snapshotValidityDays: 30,
    }),
    2026,
  );
  assert.equal(
    voucherCycle({
      assignedAt: wall("2026-03-01T10:00:00"),
      expiresAt: wall("2026-03-08T10:00:00"),
      snapshotValidityDays: null,
    }),
    2026,
  );
});

test("tanggal lahir terkunci setahun, kecuali koreksi di hari yang sama", () => {
  const changed = wall("2026-12-11T09:00:00");
  assert.equal(birthDateLockedUntil(null, changed), null);
  assert.equal(birthDateLockedUntil(changed, wall("2026-12-11T20:00:00")), null);
  assert.equal(birthDateLockedUntil(changed, wall("2026-12-12T08:00:00")), "2027-12-11");
  assert.equal(birthDateLockedUntil(changed, wall("2027-12-11T08:00:00")), null);
});
