import type { StaffPayrollSetting } from "@prisma/client";
import type { z } from "zod";
import { db } from "../db.js";
import { allow, cents, dateValue, DomainError, wallTime, type Actor } from "../lib/rules.js";
import type {
  payrollAdjustmentSchema,
  payrollPreviewSchema,
  payrollSchema,
  payrollSettingSchema,
} from "../lib/validation.js";
import { stylistCommissions, wall, type Range } from "./reports.js";

/** Judul baris bonus yang menyimpan snapshot komisi bulanan (SCRUM-19). Dicadangkan untuk sistem. */
export const COMMISSION_TITLE = "Komisi bagi hasil";

const monthIndex = (month: string) => {
  const [year, value] = month.split("-").map(Number);
  return year * 12 + value - 1;
};

/** Bulan "YYYY-MM" sebagai rentang jam dinding WIB [tanggal 1, tanggal 1 bulan berikutnya). */
export function monthRange(month: string): Range {
  const index = monthIndex(month);
  const start = new Date(Date.UTC(Math.floor(index / 12), index % 12, 1));
  const end = new Date(Date.UTC(Math.floor((index + 1) / 12), (index + 1) % 12, 1));
  return { start, end };
}

/** Bulan WIB saat ini, "YYYY-MM". */
export function currentMonth() {
  return wallTime().toISOString().slice(0, 7);
}

/** Reward kuartal jatuh di bulan ke-3, 6, 9, … sejak bulan mulai (bulan mulai = bulan pertama). */
export function isQuarterMonth(month: string, start: string | null | undefined) {
  if (!start) return false;
  const diff = monthIndex(month) - monthIndex(start);
  return diff >= 0 && diff % 3 === 2;
}

type Amounts = { amount: number }[];
interface PayrollAmounts {
  baseSalary: number;
  dailySalary: number;
  fridayBonusEnabled: boolean;
  fridayBonusAmount: number;
  quarterlyReward: number;
  targetBonusAmount: number;
  bonuses: Amounts;
  deductions: Amounts;
}

/**
 * Gaji diterima: pokok + akumulasi harian + bonus Jumat (jika aktif) + reward kuartal + bonus target
 * + bonus (termasuk snapshot komisi) − potongan. Dihitung dalam sen supaya tidak ada selisih koma.
 */
export function payrollTotal(p: PayrollAmounts) {
  const sum = (rows: Amounts) => rows.reduce((total, row) => total + cents(row.amount), 0);
  return (
    (cents(p.baseSalary) +
      cents(p.dailySalary) +
      (p.fridayBonusEnabled ? cents(p.fridayBonusAmount) : 0) +
      cents(p.quarterlyReward) +
      cents(p.targetBonusAmount) +
      sum(p.bonuses) -
      sum(p.deductions)) /
    100
  );
}

type SalarySetting = Pick<
  StaffPayrollSetting,
  | "baseSalary"
  | "dailySalary"
  | "fridayBonusAmount"
  | "fridayBonusEnabled"
  | "quarterlyRewardAmount"
  | "quarterlyRewardStartMonth"
  | "targetBonusAmount"
  | "targetRevenue"
>;

/**
 * Komponen gaji bulanan menurut SCRUM-19: uang harian = tarif × hari kerja, bonus target hanya bila
 * omzet dikerjakan mencapai target, reward kuartal di bulan penutup kuartal, komisi dari rekap komisi.
 */
export function salaryDraft(
  setting: SalarySetting,
  month: string,
  workDays: number,
  activity: { omzet: number; komisi: number },
) {
  const targetReached = setting.targetRevenue > 0 && activity.omzet >= setting.targetRevenue;
  const draft = {
    baseSalary: setting.baseSalary,
    dailyRate: setting.dailySalary,
    workDays,
    dailySalary: (cents(setting.dailySalary) * workDays) / 100,
    fridayBonusEnabled: setting.fridayBonusEnabled,
    fridayBonusAmount: setting.fridayBonusAmount,
    targetRevenue: setting.targetRevenue,
    targetReached,
    targetBonusAmount: targetReached ? setting.targetBonusAmount : 0,
    quarterlyReward: isQuarterMonth(month, setting.quarterlyRewardStartMonth)
      ? setting.quarterlyRewardAmount
      : 0,
    komisi: activity.komisi,
  };
  return {
    ...draft,
    total: payrollTotal({ ...draft, bonuses: [{ amount: activity.komisi }], deductions: [] }),
  };
}

export interface MonthActivity {
  item: number;
  omzet: number;
  komisi: number;
  perluReview: number;
  /** Hari kalender dengan minimal satu item yang dikerjakan stylist. */
  hariBertransaksi: number;
}
const NO_ACTIVITY: MonthActivity = {
  item: 0,
  omzet: 0,
  komisi: 0,
  perluReview: 0,
  hariBertransaksi: 0,
};

/** Komisi, omzet dikerjakan, dan hari bertransaksi per stylist dalam satu bulan. */
async function monthActivity(range: Range) {
  const [stylists, days] = await Promise.all([
    stylistCommissions(range),
    db.$queryRaw<{ staffId: bigint; hari: number }[]>`
      SELECT i.employee_id AS "staffId", COUNT(DISTINCT c.date::date)::int AS hari
      FROM customer_transaction_item i
      JOIN customer_transaction c ON c.id = i.transaction_id
      WHERE c.date >= ${wall(range.start)} AND c.date < ${wall(range.end)}
      GROUP BY 1`,
  ]);
  const result = new Map<string, MonthActivity>();
  for (const s of stylists)
    result.set(s.id.toString(), {
      item: s.item,
      omzet: s.omzet,
      komisi: s.komisi,
      perluReview: s.perluReview,
      hariBertransaksi: 0,
    });
  for (const d of days) {
    const key = d.staffId.toString();
    result.set(key, { ...(result.get(key) ?? NO_ACTIVITY), hariBertransaksi: d.hari });
  }
  return result;
}

function assertMonthStarted(month: string) {
  if (month > currentMonth()) throw new DomainError("Bulan tersebut belum dimulai.", 422);
}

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
  if (id) return db.staffPayrollSetting.update({ where: { id }, data });
  return db.$transaction(async (tx) => {
    // Kunci baris staf supaya klik ganda tidak membuat dua pengaturan.
    await tx.$queryRaw`SELECT id FROM staff WHERE id = ${data.staffId} FOR UPDATE`;
    if (await tx.staffPayrollSetting.findFirst({ where: { staffId: data.staffId } }))
      throw new DomainError("Pengaturan gaji staf ini sudah ada. Ubah lewat PATCH.", 409);
    return tx.staffPayrollSetting.create({ data });
  });
}
/**
 * Rekap gaji bulanan dihitung server dari pengaturan staf dan rekap komisi (SCRUM-19). Klien hanya
 * mengirim hari kerja (dari absen). Komisi disimpan sebagai baris bonus "Komisi bagi hasil" agar
 * nilainya tetap walau tarif menu berubah. Satu staf hanya punya satu rekap per bulan.
 */
export async function createPayroll(actor: Actor, input: z.infer<typeof payrollSchema>) {
  allow(actor, ["OWNER"]);
  assertMonthStarted(input.month);
  const staffId = BigInt(input.staffId);
  const range = monthRange(input.month);
  const activity = (await monthActivity(range)).get(staffId.toString()) ?? NO_ACTIVITY;
  return db.$transaction(async (tx) => {
    const [staff] = await tx.$queryRaw<{ id: bigint; name: string }[]>`
      SELECT id, name FROM staff WHERE id = ${staffId} FOR UPDATE`;
    if (!staff) throw new DomainError("Staf tidak ditemukan.", 404);
    if (await tx.staffPayroll.findFirst({ where: { staffId, month: input.month } }))
      throw new DomainError(`Rekap gaji ${staff.name} bulan ${input.month} sudah ada.`, 409);
    const setting = await tx.staffPayrollSetting.findFirst({
      where: { staffId },
      orderBy: { id: "desc" },
    });
    if (!setting) throw new DomainError(`Atur gaji ${staff.name} dulu.`, 422);
    const draft = salaryDraft(setting, input.month, input.workDays, activity);
    const now = wallTime();
    const payroll = await tx.staffPayroll.create({
      data: {
        staffId,
        month: input.month,
        workDays: input.workDays,
        notes: input.notes,
        payDate: dateValue(input.payDate),
        baseSalary: draft.baseSalary,
        dailySalary: draft.dailySalary,
        fridayBonusEnabled: draft.fridayBonusEnabled,
        fridayBonusAmount: draft.fridayBonusAmount,
        quarterlyReward: draft.quarterlyReward,
        quarterlyRewardStartMonth: setting.quarterlyRewardStartMonth,
        targetRevenue: draft.targetRevenue,
        targetBonusAmount: draft.targetBonusAmount,
        expenseCategoryId: setting.expenseCategoryId,
        expenseCategoryName: setting.expenseCategoryName,
        expenseKind: setting.expenseKind,
        createdAt: now,
      },
    });
    if (activity.komisi > 0)
      await tx.staffPayrollBonus.create({
        data: {
          payrollId: payroll.id,
          title: COMMISSION_TITLE,
          amount: activity.komisi,
          date: new Date(range.end.getTime() - 86400000),
          createdAt: now,
          notes: `Snapshot rekap komisi ${input.month}: ${activity.item} item, omzet dikerjakan Rp ${activity.omzet.toLocaleString("id-ID")}, ${activity.perluReview} item perlu review (aturan SCRUM-19).`,
        },
      });
    return tx.staffPayroll.findUniqueOrThrow({
      where: { id: payroll.id },
      include: { staff: true, bonuses: true, deductions: true },
    });
  });
}

/**
 * Pratinjau gaji satu bulan untuk semua stylist aktif (dan staf yang bekerja/direkap bulan itu):
 * pengaturan, aktivitas, draf hitungan dengan hari kerja = hari bertransaksi, dan rekap yang sudah ada.
 */
export async function payrollPreview(actor: Actor, filters: z.infer<typeof payrollPreviewSchema>) {
  allow(actor, ["OWNER"]);
  const { month } = filters;
  const range = monthRange(month);
  const [staff, settings, payrolls, activity] = await Promise.all([
    db.staff.findMany({ orderBy: { id: "asc" } }),
    db.staffPayrollSetting.findMany({ orderBy: { id: "desc" } }),
    db.staffPayroll.findMany({
      where: { month },
      include: { bonuses: { orderBy: { id: "asc" } }, deductions: { orderBy: { id: "asc" } } },
      orderBy: { id: "asc" },
    }),
    monthActivity(range),
  ]);
  const rows = staff
    .map((person) => {
      const key = person.id.toString();
      const setting = settings.find((v) => v.staffId === person.id) ?? null;
      const payroll = payrolls.find((v) => v.staffId === person.id) ?? null;
      const act = activity.get(key) ?? NO_ACTIVITY;
      return {
        staffId: person.id,
        nama: person.name,
        active: person.active ?? false,
        ...act,
        setting,
        draft: setting ? salaryDraft(setting, month, act.hariBertransaksi, act) : null,
        payroll: payroll ? { ...payroll, total: payrollTotal(payroll) } : null,
      };
    })
    .filter((row) => row.active || row.item > 0 || row.payroll);
  const now = currentMonth();
  return {
    month,
    from: range.start.toISOString().slice(0, 10),
    to: new Date(range.end.getTime() - 86400000).toISOString().slice(0, 10),
    started: month <= now,
    finished: month < now,
    rows,
  };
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
    if (kind === "bonus" && data.title.trim().toLowerCase() === COMMISSION_TITLE.toLowerCase())
      throw new DomainError(`Judul "${COMMISSION_TITLE}" dipakai untuk komisi otomatis.`, 422);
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
    // daily_salary pada rekap sudah merupakan akumulasi (tarif × hari kerja saat rekap dibuat).
    const amount = payrollTotal(payroll);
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
