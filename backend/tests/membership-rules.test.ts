import { test } from "node:test";
import assert from "node:assert/strict";
import {
  addMonths,
  hasMemberBenefits,
  membershipStatus,
  periodEnd,
  renewal,
  startPeriod,
} from "../src/lib/membership-rules.js";

const member = (memberUntil: string) => ({ memberSince: "2026-01-10", memberUntil });

test("tambah bulan menjepit ke akhir bulan, termasuk tahun kabisat", () => {
  assert.equal(addMonths("2027-01-31", 1), "2027-02-28");
  assert.equal(addMonths("2028-01-31", 1), "2028-02-29");
  assert.equal(addMonths("2026-12-11", 12), "2027-12-11");
  assert.equal(addMonths("2026-11-30", 3), "2027-02-28");
});

test("periode 12 bulan berakhir sehari sebelum tanggal yang sama tahun depan", () => {
  assert.equal(periodEnd("2026-12-11", 12), "2027-12-10");
  assert.equal(periodEnd("2026-01-01", 1), "2026-01-31");
  assert.equal(periodEnd("2028-02-29", 12), "2029-02-27");
  assert.deepEqual(startPeriod("2026-12-11", 6), {
    memberSince: "2026-12-11",
    memberUntil: "2027-06-10",
  });
});

test("status: aktif, segera berakhir 14 hari terakhir, lalu berakhir", () => {
  assert.deepEqual(membershipStatus({ memberSince: null, memberUntil: null }, "2026-12-11"), {
    state: "none",
    daysLeft: null,
  });
  assert.deepEqual(membershipStatus(member("2026-12-25"), "2026-12-11"), {
    state: "active",
    daysLeft: 14,
  });
  assert.deepEqual(membershipStatus(member("2026-12-24"), "2026-12-11"), {
    state: "expiring",
    daysLeft: 13,
  });
  assert.deepEqual(membershipStatus(member("2026-12-11"), "2026-12-11"), {
    state: "expiring",
    daysLeft: 0,
  });
  assert.deepEqual(membershipStatus(member("2026-12-10"), "2026-12-11"), {
    state: "expired",
    daysLeft: null,
  });
});

test("benefit hanya untuk member aktif atau segera berakhir", () => {
  const today = "2026-12-11";
  assert.equal(hasMemberBenefits(membershipStatus(member("2027-06-01"), today)), true);
  assert.equal(hasMemberBenefits(membershipStatus(member("2026-12-11"), today)), true);
  assert.equal(hasMemberBenefits(membershipStatus(member("2026-12-10"), today)), false);
  assert.equal(
    hasMemberBenefits(membershipStatus({ memberSince: null, memberUntil: null }, today)),
    false,
  );
});

test("perpanjang sebelum habis disambung dari tanggal berakhir, tanggal mulai tetap", () => {
  assert.deepEqual(renewal(member("2026-12-20"), "2026-12-11", 12), {
    memberSince: "2026-01-10",
    memberUntil: "2027-12-20",
  });
  assert.deepEqual(renewal(member("2026-12-11"), "2026-12-11", 1), {
    memberSince: "2026-01-10",
    memberUntil: "2027-01-11",
  });
});

test("perpanjang setelah habis dimulai lagi dari hari ini", () => {
  assert.deepEqual(renewal(member("2026-12-08"), "2026-12-11", 12), {
    memberSince: "2026-12-11",
    memberUntil: "2027-12-10",
  });
});
