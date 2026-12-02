import type { Payroll, PayrollAdjustment, PayrollPreviewRow } from "@/types/api";

/** Judul bonus yang menyimpan snapshot komisi; dicadangkan backend (SCRUM-19). */
export const COMMISSION_TITLE = "Komisi bagi hasil";

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

/** Geser bulan "YYYY-MM" sebanyak `delta` bulan. */
export function shiftMonth(month: string, delta: number) {
  const [year, value] = month.split("-").map(Number);
  const index = year * 12 + value - 1 + delta;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
}

/** Bulan dari `?bulan=`; default bulan lalu (gaji dibayar setelah tutup bulan), tidak melewati bulan ini. */
export function readMonth(value: string | null, today: string) {
  const current = today.slice(0, 7);
  if (value && MONTH.test(value) && value <= current) return value;
  return shiftMonth(current, -1);
}

const monthName = new Intl.DateTimeFormat("id-ID", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/** "2026-10" → "Oktober 2026" */
export function monthLabel(month: string) {
  const [year, value] = month.split("-").map(Number);
  return monthName.format(new Date(Date.UTC(year, value - 1, 1)));
}

/** Jumlah hari kalender dalam bulan, batas atas hari kerja. */
export function daysInMonth(month: string) {
  const [year, value] = month.split("-").map(Number);
  return new Date(Date.UTC(year, value, 0)).getUTCDate();
}

/** Tanggal default bonus/kasbon: hari ini bila masih di bulan itu, selain itu akhir bulan. */
export function adjustmentDate(month: string, today: string) {
  if (today.startsWith(month)) return today;
  return `${month}-${String(daysInMonth(month)).padStart(2, "0")}`;
}

const shortDay = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  timeZone: "Asia/Jakarta",
});

export type PayrollStatus = "unset" | "draft" | "recorded" | "paid";

export function payrollStatus(row: PayrollPreviewRow): PayrollStatus {
  if (row.payroll?.paidAt) return "paid";
  if (row.payroll) return "recorded";
  return row.setting ? "draft" : "unset";
}

export const STATUS_BADGE: Record<
  PayrollStatus,
  { label: string; variant: "secondary" | "info" | "warning" | "success" }
> = {
  unset: { label: "Belum diatur", variant: "warning" },
  draft: { label: "Draf", variant: "secondary" },
  recorded: { label: "Direkap", variant: "info" },
  paid: { label: "Dibayar", variant: "success" },
};

/** "Dibayar 3 Des" untuk status lunas, label status untuk lainnya. */
export function statusLabel(row: PayrollStatus, payroll: Payroll | null) {
  if (row === "paid" && payroll?.paidAt)
    return `Dibayar ${shortDay.format(new Date(payroll.paidAt))}`;
  return STATUS_BADGE[row].label;
}

export const PAYMENT_LABEL = { CASH: "Tunai", TRANSFER: "Transfer" } as const;

/** Pisahkan snapshot komisi dari bonus yang ditambahkan Owner. */
export function splitBonuses(bonuses: PayrollAdjustment[]) {
  const commission = bonuses.filter((bonus) => bonus.title === COMMISSION_TITLE);
  return {
    komisi: commission.reduce((sum, bonus) => sum + bonus.amount, 0),
    others: bonuses.filter((bonus) => bonus.title !== COMMISSION_TITLE),
  };
}

const rupiahPlain = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });
const rp = (value: number) => `Rp ${rupiahPlain.format(value)}`;
const cents = (value: number) => Math.round(value * 100);

export interface SalaryLine {
  key: string;
  label: string;
  detail?: string;
  amount: number;
}

export interface SalaryBreakdown {
  workDays: number;
  earnings: SalaryLine[];
  deductions: SalaryLine[];
  total: number;
}

/**
 * Rincian gaji satu stylist: dari rekap tersimpan bila ada, selain itu dari draf server dengan
 * hari kerja yang sedang diisi Owner (`workDays`). Draf dihitung ulang di sini hanya untuk tampilan;
 * angka yang disimpan tetap dihitung server.
 */
export function salaryBreakdown(row: PayrollPreviewRow, workDays?: number): SalaryBreakdown | null {
  const { payroll, draft, setting } = row;
  if (payroll) {
    const { komisi, others } = splitBonuses(payroll.bonuses);
    const rate = payroll.workDays ? payroll.dailySalary / payroll.workDays : 0;
    const earnings: SalaryLine[] = [
      {
        key: "komisi",
        label: "Komisi bagi hasil",
        detail: "Dikunci saat rekap dibuat",
        amount: komisi,
      },
      { key: "pokok", label: "Gaji pokok", amount: payroll.baseSalary },
      {
        key: "harian",
        label: "Uang harian",
        detail: `${payroll.workDays} hari × ${rp(rate)}`,
        amount: payroll.dailySalary,
      },
    ];
    if (payroll.fridayBonusEnabled)
      earnings.push({ key: "jumat", label: "Bonus Jumat", amount: payroll.fridayBonusAmount });
    if (payroll.targetRevenue > 0)
      earnings.push({
        key: "target",
        label: "Bonus target",
        detail:
          payroll.targetBonusAmount > 0
            ? `Target ${rp(payroll.targetRevenue)} tercapai`
            : `Target ${rp(payroll.targetRevenue)} belum tercapai`,
        amount: payroll.targetBonusAmount,
      });
    if (payroll.quarterlyReward > 0)
      earnings.push({ key: "kuartal", label: "Reward kuartal", amount: payroll.quarterlyReward });
    for (const bonus of others)
      earnings.push({
        key: `bonus-${bonus.id}`,
        label: bonus.title,
        detail: bonus.notes ?? undefined,
        amount: bonus.amount,
      });
    return {
      workDays: payroll.workDays,
      earnings,
      deductions: payroll.deductions.map((cut) => ({
        key: `potongan-${cut.id}`,
        label: cut.title,
        detail: cut.notes ?? undefined,
        amount: cut.amount,
      })),
      total: payroll.total,
    };
  }
  if (!draft || !setting) return null;
  const days = workDays ?? draft.workDays;
  const daily = (cents(draft.dailyRate) * days) / 100;
  const earnings: SalaryLine[] = [
    {
      key: "komisi",
      label: "Komisi bagi hasil",
      detail: `${row.item} item · omzet ${rp(row.omzet)}`,
      amount: draft.komisi,
    },
    { key: "pokok", label: "Gaji pokok", amount: draft.baseSalary },
    {
      key: "harian",
      label: "Uang harian",
      detail: `${days} hari × ${rp(draft.dailyRate)}`,
      amount: daily,
    },
  ];
  if (draft.fridayBonusEnabled)
    earnings.push({ key: "jumat", label: "Bonus Jumat", amount: draft.fridayBonusAmount });
  if (draft.targetRevenue > 0)
    earnings.push({
      key: "target",
      label: "Bonus target",
      detail: draft.targetReached
        ? `Omzet ${rp(row.omzet)} ≥ target ${rp(draft.targetRevenue)}`
        : `Omzet ${rp(row.omzet)} < target ${rp(draft.targetRevenue)}`,
      amount: draft.targetBonusAmount,
    });
  if (setting.quarterlyRewardAmount > 0)
    earnings.push({
      key: "kuartal",
      label: "Reward kuartal",
      detail: draft.quarterlyReward > 0 ? "Bulan penutup kuartal" : "Bukan bulan reward",
      amount: draft.quarterlyReward,
    });
  return {
    workDays: days,
    earnings,
    deductions: [],
    total: (cents(draft.total) - cents(draft.dailySalary) + cents(daily)) / 100,
  };
}

export interface PayrollSummary {
  status: PayrollStatus;
  workDays: number | null;
  komisi: number;
  /** Gaji pokok + uang harian. */
  fixed: number | null;
  /** Bonus Jumat, target, kuartal dan bonus tambahan (tanpa komisi). */
  bonus: number | null;
  potongan: number;
  total: number | null;
}

/** Angka satu baris tabel rekap. */
export function payrollSummary(row: PayrollPreviewRow): PayrollSummary {
  const status = payrollStatus(row);
  const breakdown = salaryBreakdown(row);
  if (!breakdown)
    return {
      status,
      workDays: null,
      komisi: row.komisi,
      fixed: null,
      bonus: null,
      potongan: 0,
      total: null,
    };
  const amount = (key: string) => breakdown.earnings.find((line) => line.key === key)?.amount ?? 0;
  const sum = (lines: SalaryLine[]) => lines.reduce((total, line) => total + cents(line.amount), 0);
  const fixed = cents(amount("pokok")) + cents(amount("harian"));
  return {
    status,
    workDays: breakdown.workDays,
    komisi: amount("komisi"),
    fixed: fixed / 100,
    bonus: (sum(breakdown.earnings) - fixed - cents(amount("komisi"))) / 100,
    potongan: sum(breakdown.deductions) / 100,
    total: breakdown.total,
  };
}

export interface PayrollTotals {
  total: number;
  komisi: number;
  paid: number;
  paidCount: number;
  unpaid: number;
  recordedCount: number;
  draftCount: number;
  unsetCount: number;
}

/** Ringkasan kartu statistik; staf tanpa pengaturan tidak ikut dijumlahkan. */
export function payrollTotals(rows: PayrollPreviewRow[]): PayrollTotals {
  const result = {
    total: 0,
    komisi: 0,
    paid: 0,
    paidCount: 0,
    unpaid: 0,
    recordedCount: 0,
    draftCount: 0,
    unsetCount: 0,
  };
  for (const row of rows) {
    const summary = payrollSummary(row);
    if (summary.status === "unset" || summary.total === null) {
      result.unsetCount += 1;
      continue;
    }
    result.total += cents(summary.total);
    result.komisi += cents(summary.komisi);
    if (summary.status === "paid") {
      result.paid += cents(summary.total);
      result.paidCount += 1;
    } else {
      result.unpaid += cents(summary.total);
      if (summary.status === "recorded") result.recordedCount += 1;
      else result.draftCount += 1;
    }
  }
  return {
    ...result,
    total: result.total / 100,
    komisi: result.komisi / 100,
    paid: result.paid / 100,
    unpaid: result.unpaid / 100,
  };
}

/** Bulan "YYYY-MM" bila rentang tepat satu bulan kalender (atau bulan berjalan s.d. hari ini). */
export function wholeMonth(range: { from: string; to: string }, today: string) {
  const month = range.from.slice(0, 7);
  if (!range.from.endsWith("-01") || range.to.slice(0, 7) !== month) return null;
  const last = `${month}-${String(daysInMonth(month)).padStart(2, "0")}`;
  return range.to === last || range.to === today ? month : null;
}

export interface PayStatusBadge {
  label: string;
  variant: "info" | "success";
}

/** Status gaji per stylist untuk halaman Komisi: hanya yang sudah direkap atau dibayar. */
export function payStatusBadges(rows: PayrollPreviewRow[]) {
  const result = new Map<string, PayStatusBadge>();
  for (const row of rows) {
    const status = payrollStatus(row);
    if (status === "paid" && row.payroll?.paidAt)
      result.set(row.staffId, {
        label: `Gaji dibayar ${shortDay.format(new Date(row.payroll.paidAt))}`,
        variant: "success",
      });
    else if (status === "recorded")
      result.set(row.staffId, { label: "Masuk rekap gaji", variant: "info" });
  }
  return result;
}
