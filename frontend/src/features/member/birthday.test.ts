import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  birthdayOffset,
  formatBirthday,
  isBirthdaySoon,
  isBirthdayUpcoming,
  todayJakarta,
  upcomingMonths,
} from "./birthday";

describe("birthday", () => {
  it("selisih hari ke ulang tahun terdekat", () => {
    assert.equal(birthdayOffset("1995-12-03", "2026-12-01"), 2);
    assert.equal(birthdayOffset("1995-11-28", "2026-12-01"), -3);
    assert.equal(birthdayOffset("1990-12-01", "2026-12-01"), 0);
  });

  it("melewati pergantian tahun", () => {
    assert.equal(birthdayOffset("2001-01-02", "2026-12-30"), 3);
    assert.equal(birthdayOffset("2001-12-29", "2027-01-02"), -4);
  });

  it("29 Feb dirayakan 28 Feb di tahun non-kabisat", () => {
    assert.equal(birthdayOffset("2000-02-29", "2027-02-27"), 1);
    assert.equal(birthdayOffset("2000-02-29", "2028-02-29"), 0);
  });

  it("rentang minggu ini dan 7 hari ke depan", () => {
    assert.equal(isBirthdaySoon("1995-12-08", "2026-12-01"), true);
    assert.equal(isBirthdaySoon("1995-12-09", "2026-12-01"), false);
    assert.equal(isBirthdaySoon(null, "2026-12-01"), false);
    assert.equal(isBirthdayUpcoming("1995-11-28", "2026-12-01"), false);
    assert.equal(isBirthdayUpcoming("1995-12-05", "2026-12-01"), true);
  });

  it("bulan yang dicakup 7 hari ke depan", () => {
    assert.deepEqual(upcomingMonths("2026-12-01"), [12]);
    assert.deepEqual(upcomingMonths("2026-12-28"), [12, 1]);
  });

  it("format dan tanggal WIB", () => {
    assert.equal(formatBirthday("1995-12-02"), "2 Des");
    assert.equal(todayJakarta(new Date("2026-11-30T18:30:00Z")), "2026-12-01");
  });
});
