import type { Prisma } from "@prisma/client";
import { db } from "../db.js";
import {
  addDays,
  allow,
  BIRTHDAY_TEMPLATE_NAME,
  DomainError,
  operations,
  wallTime,
  type Actor,
} from "../lib/rules.js";
import {
  birthDateLockedUntil,
  immediateCycle,
  planBirthdayVoucher,
  voucherCycle,
  type BasisDates,
  type Day,
} from "../lib/birthday-rules.js";
import { hasMemberBenefits } from "../lib/membership-rules.js";
import { customerMembership } from "./membership.js";
import { GENERAL_CUSTOMER_PREFIX } from "./segments.js";
import { voucherData } from "./vouchers.js";

type Tx = Prisma.TransactionClient;
const toDay = (date: Date) => date.toISOString().slice(0, 10);
const longDate = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const formatDay = (day: Day) => longDate.format(new Date(`${day}T00:00:00Z`));

export function isGeneralCustomerName(name: string) {
  return name.trim().toLowerCase().startsWith(GENERAL_CUSTOMER_PREFIX);
}

/** Tolak perubahan tanggal lahir yang masih terkunci. */
export function assertBirthDateEditable(changedAt: Date | null, now: Date) {
  const until = birthDateLockedUntil(changedAt, now);
  if (until)
    throw new DomainError(
      `Tanggal lahir hanya bisa diubah setahun sekali. Bisa diubah lagi mulai ${formatDay(until)}.`,
      409,
    );
}

const isBirthdayVoucher = (customerId: bigint): Prisma.MemberVoucherWhereInput => ({
  customerId,
  OR: [{ template: { name: BIRTHDAY_TEMPLATE_NAME } }, { snapshotName: BIRTHDAY_TEMPLATE_NAME }],
});

async function loadState(tx: Tx, customerId: bigint, lock: boolean) {
  // Kunci baris pelanggan supaya klik ganda tidak menerbitkan dua voucher di siklus yang sama.
  if (lock) await tx.$queryRaw`SELECT id FROM customer WHERE id = ${customerId} FOR UPDATE`;
  const customer = await tx.customer.findUniqueOrThrow({ where: { id: customerId } });
  const vouchers = await tx.memberVoucher.findMany({
    where: isBirthdayVoucher(customerId),
    include: { treatments: true, packages: true },
    orderBy: { id: "desc" },
  });
  const templates = await tx.voucherTemplate.findMany({
    where: { name: BIRTHDAY_TEMPLATE_NAME },
    include: { treatments: true, packages: true },
    orderBy: { id: "desc" },
  });
  const template = templates.find((v) => v.active) ?? templates[0] ?? null;
  const now = wallTime();
  const today = toDay(now);
  const dates: BasisDates = {
    birthDate: customer.birthDate ? toDay(customer.birthDate) : null,
    memberSince: customer.memberSince ? toDay(customer.memberSince) : null,
  };
  const claimed = new Set(vouchers.map(voucherCycle));
  const plan = planBirthdayVoucher(dates, today, template?.validityDays ?? 30, claimed);
  const membership = customerMembership(customer, today);
  return { customer, vouchers, template, now, today, dates, claimed, plan, membership };
}
type State = Awaited<ReturnType<typeof loadState>>;

type Reason =
  "general" | "not-member" | "member-expired" | "no-template" | "inactive-template" | "no-window";
function blockedBy(state: State): Reason | null {
  if (isGeneralCustomerName(state.customer.name)) return "general";
  if (state.membership.state === "none") return "not-member";
  if (!hasMemberBenefits(state.membership)) return "member-expired";
  if (!state.template) return "no-template";
  if (!state.template.active) return "inactive-template";
  if (!state.plan.window) return "no-window";
  return null;
}
const MESSAGES: Record<Reason, string> = {
  general: "Pelanggan Umum tidak mendapat voucher ulang tahun.",
  "not-member": "Voucher ulang tahun khusus member.",
  "member-expired": "Keanggotaan sudah berakhir. Perpanjang dulu untuk voucher ulang tahun.",
  "no-template": "Voucher ulang tahun belum diatur.",
  "inactive-template": "Voucher ulang tahun sedang dinonaktifkan.",
  "no-window": "Belum masa voucher ulang tahun, atau voucher tahun ini sudah diberikan.",
};

function createVoucher(tx: Tx, state: State, start: Day) {
  const template = state.template!;
  return tx.memberVoucher.create({
    data: voucherData(
      template,
      state.customer.id,
      state.now,
      new Date(`${addDays(start, template.validityDays)}T00:00:00Z`),
    ),
    include: { treatments: true, packages: true },
  });
}

/**
 * Dipanggil setelah tanggal lahir baru diisi atau pelanggan baru jadi member (aturan 3).
 * Menerbitkan voucher yang berlaku mulai hari ini, atau null bila tidak berhak.
 */
export async function grantOnFill(tx: Tx, customerId: bigint) {
  const state = await loadState(tx, customerId, true);
  if (isGeneralCustomerName(state.customer.name) || !state.template?.active) return null;
  if (!hasMemberBenefits(state.membership)) return null;
  if (immediateCycle(state.dates, state.today, state.claimed) === null) return null;
  return createVoucher(tx, state, state.today);
}

/** Status voucher ulang tahun untuk kasir dan detail pelanggan. */
export async function birthdayVoucherStatus(actor: Actor, customerId: bigint) {
  allow(actor, operations);
  await db.memberVoucher.updateMany({
    where: { customerId, status: "ACTIVE", expiresAt: { lte: wallTime() } },
    data: { status: "EXPIRED" },
  });
  return db.$transaction(async (tx) => {
    const state = await loadState(tx, customerId, false);
    const reason = blockedBy(state);
    const year = Number(state.today.slice(0, 4));
    const voucher =
      state.vouchers.find((v) => v.status === "ACTIVE") ??
      state.vouchers.find((v) => voucherCycle(v) === year) ??
      null;
    const template = state.template;
    return {
      member: hasMemberBenefits(state.membership),
      memberSince: state.dates.memberSince,
      memberUntil: state.customer.memberUntil?.toISOString().slice(0, 10) ?? null,
      membership: state.membership,
      birthDate: state.dates.birthDate,
      basis: state.plan.basis,
      eligible: reason === null,
      reason,
      window: state.plan.window,
      next: state.plan.next,
      voucher,
      birthDateLockedUntil: birthDateLockedUntil(state.customer.birthDateChangedAt, state.now),
      template: template && {
        id: template.id,
        active: template.active,
        discountType: template.discountType,
        discountValue: template.discountValue,
        minimumTransaction: template.minimumTransaction,
        validityDays: template.validityDays,
      },
    };
  });
}

/** Terbitkan voucher ulang tahun di masa ultah/ulang tahun keanggotaan (dari kasir). */
export async function issueBirthdayVoucher(actor: Actor, customerId: bigint) {
  allow(actor, operations);
  return db.$transaction(async (tx) => {
    const state = await loadState(tx, customerId, true);
    const reason = blockedBy(state);
    if (reason) throw new DomainError(MESSAGES[reason], reason === "general" ? 422 : 409);
    return createVoucher(tx, state, state.plan.window!.start);
  });
}
