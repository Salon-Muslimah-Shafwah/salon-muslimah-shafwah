import type { z } from "zod";
import { db } from "../db.js";
import { allow, cents, dateValue, DomainError, wallTime, type Actor } from "../lib/rules.js";
import type {
  financeCategorySchema,
  expenseSchema,
  budgetSchema,
  recurringSchema,
  reconciliationSchema,
} from "../lib/validation.js";

export async function listFinance(actor: Actor) {
  allow(actor, ["OWNER"]);
  const [categories, expenses, recurringExpenses, budgets, reconciliations] = await Promise.all([
    db.financeCategory.findMany({ orderBy: { id: "desc" } }),
    db.financeExpense.findMany({ orderBy: [{ date: "desc" }, { id: "desc" }], take: 100 }),
    db.recurringExpense.findMany({ orderBy: { id: "desc" } }),
    db.monthlyBudget.findMany({ orderBy: [{ month: "desc" }, { id: "desc" }], take: 100 }),
    db.cashReconciliation.findMany({ orderBy: [{ date: "desc" }, { id: "desc" }], take: 100 }),
  ]);
  return { categories, expenses, recurringExpenses, budgets, reconciliations };
}
export async function saveFinanceCategory(
  actor: Actor,
  data: z.infer<typeof financeCategorySchema>,
  id?: bigint,
) {
  allow(actor, ["OWNER"]);
  return id
    ? db.financeCategory.update({ where: { id }, data })
    : db.financeCategory.create({ data: { ...data, createdAt: wallTime() } });
}
export async function createExpense(actor: Actor, data: z.infer<typeof expenseSchema>) {
  allow(actor, ["OWNER"]);
  return db.financeExpense.create({
    data: { ...data, date: dateValue(data.date)!, createdAt: wallTime() },
  });
}
export async function saveBudget(actor: Actor, data: z.infer<typeof budgetSchema>, id?: bigint) {
  allow(actor, ["OWNER"]);
  return id
    ? db.monthlyBudget.update({ where: { id }, data })
    : db.monthlyBudget.create({ data: { ...data, createdAt: wallTime() } });
}
export async function saveRecurringExpense(
  actor: Actor,
  input: z.infer<typeof recurringSchema>,
  id?: bigint,
) {
  allow(actor, ["OWNER"]);
  if (input.startDate && input.endDate && input.startDate > input.endDate)
    throw new DomainError("Tanggal akhir harus setelah tanggal mulai.", 422);
  const data = {
    ...input,
    startDate: dateValue(input.startDate),
    endDate: dateValue(input.endDate),
    nextDueDate: dateValue(input.nextDueDate),
  };
  return id
    ? db.recurringExpense.update({ where: { id }, data })
    : db.recurringExpense.create({ data: { ...data, createdAt: wallTime() } });
}
export async function reconcileCash(actor: Actor, data: z.infer<typeof reconciliationSchema>) {
  allow(actor, ["OWNER"]);
  const difference = (cents(data.actualCash) - cents(data.expectedCash)) / 100;
  return db.cashReconciliation.create({
    data: {
      ...data,
      date: dateValue(data.date)!,
      createdAt: wallTime(),
      difference,
      status: difference === 0 ? "MATCH" : difference > 0 ? "SURPLUS" : "DEFICIT",
    },
  });
}
