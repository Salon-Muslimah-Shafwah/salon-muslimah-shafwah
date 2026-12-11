import { test } from "node:test";
import assert from "node:assert/strict";
import { voucherLastDay } from "@/features/kasir/voucher";
import { formatDate } from "@/lib/format";
import type { BirthdayVoucherStatus, MemberVoucher } from "@/types/api";
import { birthDateLockedUntil, birthdayVoucherSummary, offersBirthdayVoucher } from "./membership";

const status = (patch: Partial<BirthdayVoucherStatus>): BirthdayVoucherStatus => ({
  member: true,
  memberSince: "2026-05-15",
  birthDate: "1990-08-10",
  basis: "birthday",
  eligible: false,
  reason: "no-window",
  window: null,
  next: "2027-08-10",
  voucher: null,
  birthDateLockedUntil: null,
  template: null,
  ...patch,
});
const voucher = (patch: Partial<MemberVoucher>) =>
  ({ status: "ACTIVE", expiresAt: "2027-01-10T00:00:00.000+07:00", ...patch }) as MemberVoucher;

test("tanggal lahir terkunci setahun, kecuali kosong atau koreksi hari yang sama", () => {
  const changed = { birthDate: "1990-08-10", birthDateChangedAt: "2026-12-11T09:00:00.000+07:00" };
  assert.equal(birthDateLockedUntil(changed, "2026-12-11"), null);
  assert.equal(birthDateLockedUntil(changed, "2026-12-12"), "2027-12-11");
  assert.equal(birthDateLockedUntil(changed, "2027-12-11"), null);
  assert.equal(birthDateLockedUntil({ ...changed, birthDate: null }, "2026-12-12"), null);
  assert.equal(birthDateLockedUntil({ ...changed, birthDateChangedAt: null }, "2026-12-12"), null);
});

test("hari terakhir voucher: sehari sebelum batas pukul 00.00", () => {
  assert.equal(
    formatDate(voucherLastDay("2027-01-10T00:00:00.000+07:00")),
    formatDate("2027-01-09"),
  );
});

test("kasir menawarkan voucher di masa ultah atau bila voucher masih aktif", () => {
  assert.equal(offersBirthdayVoucher(null), false);
  assert.equal(offersBirthdayVoucher(status({ eligible: true, reason: null })), true);
  assert.equal(offersBirthdayVoucher(status({ voucher: voucher({}) })), true);
  assert.equal(offersBirthdayVoucher(status({ voucher: voucher({ status: "USED" }) })), false);
  assert.equal(offersBirthdayVoucher(status({ member: false, eligible: true })), false);
});

test("ringkasan voucher ulang tahun mengikuti status", () => {
  assert.equal(birthdayVoucherSummary(status({ member: false, reason: "not-member" })).tone, "off");
  assert.match(birthdayVoucherSummary(status({ voucher: voucher({}) })).detail!, /s\/d 9 Jan 2027/);
  const ready = birthdayVoucherSummary(
    status({
      eligible: true,
      reason: null,
      window: { cycle: 2026, start: "2026-12-01", end: "2026-12-30" },
    }),
  );
  assert.equal(ready.tone, "ready");
  assert.match(
    birthdayVoucherSummary(status({ voucher: voucher({ status: "USED" }) })).title,
    /dipakai/,
  );
  const anniversary = birthdayVoucherSummary(
    status({ basis: "anniversary", birthDate: null, next: "2027-05-15" }),
  );
  assert.match(anniversary.title, /15 Mei 2027/);
  assert.match(anniversary.detail!, /ulang tahun keanggotaan/);
});
