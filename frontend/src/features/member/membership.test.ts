import { test } from "node:test";
import assert from "node:assert/strict";
import { voucherLastDay } from "@/features/kasir/voucher";
import { formatDate } from "@/lib/format";
import type { BirthdayVoucherStatus, MemberVoucher } from "@/types/api";
import {
  addMonths,
  birthDateLockedUntil,
  birthdayVoucherSummary,
  hasMemberBenefits,
  membershipBadge,
  membershipNote,
  membershipStatus,
  nextPeriod,
  offersBirthdayVoucher,
  periodEnd,
  renewalReminderText,
} from "./membership";

const status = (patch: Partial<BirthdayVoucherStatus>): BirthdayVoucherStatus => ({
  member: true,
  memberSince: "2026-05-15",
  memberUntil: "2028-05-14",
  membership: { state: "active", daysLeft: 520 },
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

test("status member: aktif, segera berakhir 14 hari terakhir, lalu berakhir", () => {
  const member = (memberUntil: string) => ({ memberSince: "2026-01-10", memberUntil });
  const today = "2026-12-11";
  assert.deepEqual(membershipStatus({ memberSince: null, memberUntil: null }, today), {
    state: "none",
    daysLeft: null,
  });
  assert.deepEqual(membershipStatus(member("2026-12-25"), today), {
    state: "active",
    daysLeft: 14,
  });
  assert.deepEqual(membershipStatus(member("2026-12-24"), today), {
    state: "expiring",
    daysLeft: 13,
  });
  assert.deepEqual(membershipStatus(member("2026-12-11"), today), {
    state: "expiring",
    daysLeft: 0,
  });
  assert.deepEqual(membershipStatus(member("2026-12-10"), today), {
    state: "expired",
    daysLeft: null,
  });
  assert.equal(hasMemberBenefits(member("2026-12-11"), today), true);
  assert.equal(hasMemberBenefits(member("2026-12-10"), today), false);
});

test("badge dan keterangan masa member", () => {
  assert.equal(membershipBadge({ state: "none", daysLeft: null }), null);
  assert.deepEqual(membershipBadge({ state: "active", daysLeft: 200 }), {
    text: "Member",
    variant: "success",
  });
  assert.deepEqual(membershipBadge({ state: "expiring", daysLeft: 5 }), {
    text: "Member · 5 hari lagi",
    variant: "warning",
  });
  assert.equal(membershipBadge({ state: "expiring", daysLeft: 0 })?.text, "Berakhir hari ini");
  assert.deepEqual(membershipBadge({ state: "expired", daysLeft: null }), {
    text: "Member berakhir",
    variant: "secondary",
  });
  assert.equal(membershipBadge({ state: "expiring", daysLeft: 5 }, true)?.text, "5 hari lagi");
  assert.equal(membershipBadge({ state: "expired", daysLeft: null }, true)?.text, "Berakhir");
  const customer = { memberSince: "2026-01-10", memberUntil: "2026-12-16" };
  assert.equal(
    membershipNote(customer, { state: "expiring", daysLeft: 5 }),
    `Berakhir ${formatDate("2026-12-16")}, 5 hari lagi. Tawarkan perpanjangan.`,
  );
  assert.equal(
    membershipNote(customer, { state: "expired", daysLeft: null }),
    `Berakhir ${formatDate("2026-12-16")}. Benefit member tidak berlaku lagi.`,
  );
});

test("perpanjangan disambung dari tanggal berakhir; setelah habis mulai hari ini", () => {
  const today = "2026-12-11";
  assert.deepEqual(
    nextPeriod({ memberSince: "2026-01-10", memberUntil: "2026-12-20" }, today, 12),
    {
      start: "2026-12-21",
      end: "2027-12-20",
      extends: true,
    },
  );
  assert.deepEqual(
    nextPeriod({ memberSince: "2025-01-10", memberUntil: "2026-12-08" }, today, 12),
    {
      start: today,
      end: "2027-12-10",
      extends: false,
    },
  );
  assert.deepEqual(nextPeriod({ memberSince: null, memberUntil: null }, today, 6), {
    start: today,
    end: "2027-06-10",
    extends: false,
  });
  assert.equal(periodEnd("2027-01-31", 1), "2027-02-27");
  assert.equal(addMonths("2028-01-31", 1), "2028-02-29");
});

test("voucher ultah yang sudah terbit tetap ditawarkan walau keanggotaan berakhir", () => {
  const expired = {
    member: false,
    eligible: false,
    reason: "member-expired" as const,
    membership: { state: "expired" as const, daysLeft: null },
  };
  assert.equal(offersBirthdayVoucher(status({ ...expired, voucher: voucher({}) })), true);
  assert.equal(offersBirthdayVoucher(status(expired)), false);
  assert.equal(birthdayVoucherSummary(status(expired)).title, "Voucher ulang tahun berhenti");
});

test("pesan WhatsApp pengingat perpanjangan menyebut tanggal berakhir tanpa promo", () => {
  const until = formatDate("2026-12-16");
  assert.equal(
    renewalReminderText(
      "Ibu Rina Lestari",
      { memberSince: "2026-01-10", memberUntil: "2026-12-16" },
      "2026-12-11",
    ),
    `Assalamu'alaikum Kak Rina, ini dari Salon Muslimah Shafwah. Keanggotaan member Kakak berlaku sampai ${until}. Kakak bisa memperpanjangnya saat berkunjung berikutnya. Terima kasih.`,
  );
  assert.match(
    renewalReminderText(
      "Rina",
      { memberSince: "2026-01-10", memberUntil: "2026-12-16" },
      "2026-12-20",
    ),
    /sudah berakhir pada/,
  );
});

test("voucher berikutnya setelah keanggotaan berakhir diberi catatan perpanjang", () => {
  const summary = birthdayVoucherSummary(
    status({ memberUntil: "2026-12-16", next: "2027-04-17", basis: "birthday" }),
  );
  assert.equal(summary.title, `Voucher berikutnya mulai ${formatDate("2027-04-17")}`);
  assert.equal(
    summary.detail,
    `Perlu perpanjang member dulu, karena keanggotaan berakhir ${formatDate("2026-12-16")}.`,
  );
  assert.equal(
    birthdayVoucherSummary(status({ memberUntil: "2027-12-01", next: "2027-04-17" })).detail,
    "Mulai hari ulang tahun, berlaku 30 hari.",
  );
});
