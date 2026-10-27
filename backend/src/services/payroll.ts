import type { z } from "zod";
import { db } from "../db.js";
import { allow, cents, dateValue, DomainError, wallTime, type Actor } from "../lib/rules.js";
import type {
  payrollSettingSchema,
  payrollSchema,
  payrollAdjustmentSchema,
} from "../lib/validation.js";

export async function listPayroll(actor: Actor) {
  allow(actor, ["OWNER"]);
  const [payrolls, settings] = await Promise.all([
    db.staffPayroll.findMany({
      include: { staff: true, bonuses: true, deductions: true },
      orderBy: [{ month: "desc" }, { id: "desc" }],
      take: 100,
    }),
    db.staffPayrollSetting.findMany({ include: { staff: true }, orderBy: { id: "desc" } }),
  ]);
  return { payrolls, settings };
}
export async function savePayrollSetting(
  actor: Actor,
  input: z.infer<typeof payrollSettingSchema>,
  id?: bigint,
) {
  allow(actor, ["OWNER"]);
  const data = { ...input, staffId: BigInt(input.staffId), updatedAt: wallTime() };
  return id
    ? db.staffPayrollSetting.update({ where: { id }, data })
    : db.staffPayrollSetting.create({ data });
}
export async function createPayroll(actor: Actor, input: z.infer<typeof payrollSchema>) {
  allow(actor, ["OWNER"]);
  return db.staffPayroll.create({
    data: {
      ...input,
      staffId: BigInt(input.staffId),
      createdAt: wallTime(),
      payDate: dateValue(input.payDate),
    },
  });
}
export async function addPayrollAdjustment(
  actor: Actor,
  payrollId: bigint,
  data: z.infer<typeof payrollAdjustmentSchema>,
  kind: "bonus" | "deduction",
) {
  allow(actor, ["OWNER"]);
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM staff_payroll WHERE id = ${payrollId} FOR UPDATE`;
    const payroll = await tx.staffPayroll.findUniqueOrThrow({ where: { id: payrollId } });
    if (payroll.paidAt || payroll.financeExpenseId)
      throw new DomainError("Payroll sudah dibayar.", 409);
    const values = { ...data, payrollId, createdAt: wallTime(), date: dateValue(data.date)! };
    return kind === "bonus"
      ? tx.staffPayrollBonus.create({ data: values })
      : tx.staffPayrollDeduction.create({ data: values });
  });
}
export async function payPayroll(actor: Actor, id: bigint, paymentMethod: "CASH" | "TRANSFER") {
  allow(actor, ["OWNER"]);
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM staff_payroll WHERE id = ${id} FOR UPDATE`;
    const payroll = await tx.staffPayroll.findUniqueOrThrow({
      where: { id },
      include: { staff: true, bonuses: true, deductions: true },
    });
    if (payroll.paidAt || payroll.financeExpenseId) return payroll;
    // daily_salary pada rekap sudah merupakan akumulasi, bukan tarif per hari.
    const amount =
      (cents(payroll.baseSalary) +
        cents(payroll.dailySalary) +
        (payroll.fridayBonusEnabled ? cents(payroll.fridayBonusAmount) : 0) +
        cents(payroll.quarterlyReward) +
        cents(payroll.targetBonusAmount) +
        payroll.bonuses.reduce((sum, v) => sum + cents(v.amount), 0) -
        payroll.deductions.reduce((sum, v) => sum + cents(v.amount), 0)) /
      100;
    cents(amount);
    const now = wallTime();
    const expense = await tx.financeExpense.create({
      data: {
        amount,
        categoryId: payroll.expenseCategoryId,
        categoryName: payroll.expenseCategoryName,
        kind: payroll.expenseKind,
        paymentMethod,
        date: dateValue(now.toISOString().slice(0, 10))!,
        createdAt: now,
        vendor: payroll.staff.name,
        notes: `Payroll ${payroll.month} #${payroll.id}`,
      },
    });
    await tx.posAudit.create({ data: { adminId: actor.id, action: "PAYROLL_PAID", entityId: id } });
    return tx.staffPayroll.update({
      where: { id },
      data: { paidAt: now, paymentMethod, financeExpenseId: expense.id, updatedAt: now },
      include: { bonuses: true, deductions: true, staff: true },
    });
  });
}
