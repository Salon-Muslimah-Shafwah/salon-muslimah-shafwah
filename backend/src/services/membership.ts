import type { Customer, Prisma } from "@prisma/client";
import type { z } from "zod";
import { db } from "../db.js";
import {
  DEFAULT_PERIOD_MONTHS,
  membershipStatus,
  type MembershipDates,
} from "../lib/membership-rules.js";
import { allow, jakartaParts, operations, wallTime, type Actor } from "../lib/rules.js";
import type { membershipSettingsSchema } from "../lib/validation.js";

type Tx = Prisma.TransactionClient;
const toDay = (date: Date) => date.toISOString().slice(0, 10);

export const todayWib = () => jakartaParts(new Date()).day;

export function membershipDates(customer: Pick<Customer, "memberSince" | "memberUntil">) {
  return {
    memberSince: customer.memberSince ? toDay(customer.memberSince) : null,
    memberUntil: customer.memberUntil ? toDay(customer.memberUntil) : null,
  } satisfies MembershipDates;
}

export function customerMembership(
  customer: Pick<Customer, "memberSince" | "memberUntil">,
  today = todayWib(),
) {
  return membershipStatus(membershipDates(customer), today);
}

/** Lama masa member untuk pendaftaran/perpanjangan berikutnya. */
export async function membershipPeriodMonths(tx: Tx | typeof db = db) {
  const setting = await tx.membershipSetting.findUnique({ where: { id: 1 } });
  return setting?.periodMonths ?? DEFAULT_PERIOD_MONTHS;
}

export async function getMembershipSettings(actor: Actor) {
  allow(actor, operations);
  return { periodMonths: await membershipPeriodMonths() };
}

/** Hanya berlaku untuk pendaftaran dan perpanjangan berikutnya; tanggal berakhir lama tetap. */
export async function updateMembershipSettings(
  actor: Actor,
  data: z.infer<typeof membershipSettingsSchema>,
) {
  allow(actor, ["OWNER"]);
  const setting = await db.membershipSetting.upsert({
    where: { id: 1 },
    create: { id: 1, periodMonths: data.periodMonths },
    update: { periodMonths: data.periodMonths, updatedAt: wallTime() },
  });
  return { periodMonths: setting.periodMonths };
}
