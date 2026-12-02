import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Payroll, PayrollPreviewRow } from "@/types/api";
import {
  adjustmentDate,
  monthLabel,
  payrollSummary,
  payrollTotals,
  readMonth,
  salaryBreakdown,
  shiftMonth,
  statusLabel,
  payStatusBadges,
  wholeMonth,
} from "./salary";

const setting = {
  id: "1",
  staffId: "2",
  baseSalary: 1_000_000,
  dailySalary: 25_000,
  fridayBonusEnabled: true,
  fridayBonusAmount: 20_000,
  targetRevenue: 6_000_000,
  targetBonusAmount: 100_000,
  quarterlyRewardAmount: 150_000,
  quarterlyRewardStartMonth: "2026-08",
  expenseCategoryId: null,
  expenseCategoryName: null,
  expenseKind: null,
};

function row(overrides: Partial<PayrollPreviewRow> = {}): PayrollPreviewRow {
  return {
    staffId: "2",
    nama: "Ningsih",
    active: true,
    item: 131,
    omzet: 6_688_000,
    komisi: 600_800,
    perluReview: 0,
    hariBertransaksi: 26,
    setting,
    draft: {
      baseSalary: 1_000_000,
      dailyRate: 25_000,
      workDays: 26,
      dailySalary: 650_000,
      fridayBonusEnabled: true,
      fridayBonusAmount: 20_000,
      targetRevenue: 6_000_000,
      targetReached: true,
      targetBonusAmount: 100_000,
      quarterlyReward: 150_000,
      komisi: 600_800,
      total: 2_520_800,
    },
    payroll: null,
    ...overrides,
  };
}

const recorded: Payroll = {
  id: "9",
  staffId: "2",
  month: "2026-10",
  workDays: 24,
  baseSalary: 1_000_000,
  dailySalary: 600_000,
  fridayBonusEnabled: true,
  fridayBonusAmount: 20_000,
  quarterlyReward: 150_000,
  targetRevenue: 6_000_000,
  targetBonusAmount: 100_000,
  notes: null,
  paidAt: null,
  paymentMethod: null,
  financeExpenseId: null,
  bonuses: [
    {
      id: "1",
      payrollId: "9",
      title: "Komisi bagi hasil",
      amount: 600_800,
      date: "2026-10-31",
      notes: null,
    },
    { id: "2", payrollId: "9", title: "Lembur", amount: 50_000, date: "2026-10-31", notes: null },
  ],
  deductions: [
    { id: "3", payrollId: "9", title: "Kasbon", amount: 200_000, date: "2026-10-20", notes: null },
  ],
  total: 2_320_800,
};

describe("bulan penggajian", () => {
  it("default bulan lalu, tidak bisa melewati bulan ini", () => {
    assert.equal(readMonth(null, "2026-12-02"), "2026-11");
    assert.equal(readMonth("2026-10", "2026-12-02"), "2026-10");
    assert.equal(readMonth("2027-01", "2026-12-02"), "2026-11");
    assert.equal(readMonth("2026-13", "2026-12-02"), "2026-11");
    assert.equal(readMonth(null, "2026-01-15"), "2025-12");
  });
  it("geser bulan, label dan tanggal default bonus/kasbon", () => {
    assert.equal(shiftMonth("2026-12", 1), "2027-01");
    assert.equal(shiftMonth("2026-01", -1), "2025-12");
    assert.equal(monthLabel("2026-10"), "Oktober 2026");
    assert.equal(adjustmentDate("2026-02", "2026-12-02"), "2026-02-28");
    assert.equal(adjustmentDate("2026-12", "2026-12-02"), "2026-12-02");
  });
});

describe("rincian gaji", () => {
  it("draf menghitung ulang uang harian saat hari kerja diubah", () => {
    const draft = salaryBreakdown(row(), 22)!;
    const harian = draft.earnings.find((line) => line.key === "harian")!;
    assert.equal(harian.amount, 550_000);
    assert.equal(harian.detail, "22 hari × Rp 25.000");
    assert.equal(draft.total, 2_520_800 - 100_000);
    assert.equal(salaryBreakdown(row())!.total, 2_520_800);
  });

  it("target tidak tercapai tetap tampil dengan Rp 0", () => {
    const base = row();
    const missed = row({
      omzet: 5_000_000,
      draft: { ...base.draft!, targetReached: false, targetBonusAmount: 0 },
    });
    const target = salaryBreakdown(missed)!.earnings.find((line) => line.key === "target")!;
    assert.equal(target.amount, 0);
    assert.match(target.detail!, /< target/);
  });

  it("rekap tersimpan memisahkan komisi dari bonus lain dan kasbon", () => {
    const breakdown = salaryBreakdown(row({ payroll: recorded }))!;
    assert.deepEqual(
      breakdown.earnings.map((line) => [line.label, line.amount]),
      [
        ["Komisi bagi hasil", 600_800],
        ["Gaji pokok", 1_000_000],
        ["Uang harian", 600_000],
        ["Bonus Jumat", 20_000],
        ["Bonus target", 100_000],
        ["Reward kuartal", 150_000],
        ["Lembur", 50_000],
      ],
    );
    assert.equal(breakdown.earnings[2].detail, "24 hari × Rp 25.000");
    assert.deepEqual(
      breakdown.deductions.map((line) => line.amount),
      [200_000],
    );
    assert.equal(breakdown.total, 2_320_800);
    assert.deepEqual(payrollSummary(row({ payroll: recorded })), {
      status: "recorded",
      workDays: 24,
      komisi: 600_800,
      fixed: 1_600_000,
      bonus: 320_000,
      potongan: 200_000,
      total: 2_320_800,
    });
  });

  it("total kartu: dibayar, belum dibayar, staf belum diatur tidak dijumlah", () => {
    const paid = {
      ...recorded,
      paidAt: "2026-11-03T10:00:00.000+07:00",
      paymentMethod: "CASH" as const,
    };
    const totals = payrollTotals([
      row(),
      row({ staffId: "3", payroll: paid }),
      row({ staffId: "4", setting: null, draft: null }),
    ]);
    assert.equal(totals.total, 2_520_800 + 2_320_800);
    assert.equal(totals.paid, 2_320_800);
    assert.equal(totals.unpaid, 2_520_800);
    assert.equal(totals.komisi, 600_800 * 2);
    assert.deepEqual(
      [totals.paidCount, totals.draftCount, totals.recordedCount, totals.unsetCount],
      [1, 1, 0, 1],
    );
    assert.equal(statusLabel("paid", paid), "Dibayar 3 Nov");
  });
});

describe("status gaji di halaman Komisi", () => {
  it("hanya untuk rentang satu bulan penuh", () => {
    assert.equal(wholeMonth({ from: "2026-10-01", to: "2026-10-31" }, "2026-12-02"), "2026-10");
    assert.equal(wholeMonth({ from: "2026-12-01", to: "2026-12-02" }, "2026-12-02"), "2026-12");
    assert.equal(wholeMonth({ from: "2026-10-01", to: "2026-10-30" }, "2026-12-02"), null);
    assert.equal(wholeMonth({ from: "2026-10-02", to: "2026-10-31" }, "2026-12-02"), null);
    assert.equal(wholeMonth({ from: "2026-10-01", to: "2026-11-30" }, "2026-12-02"), null);
  });
  it("badge untuk direkap dan dibayar saja", () => {
    const paid = { ...recorded, paidAt: "2026-11-03T10:00:00.000+07:00" };
    const badges = payStatusBadges([
      row(),
      row({ staffId: "3", payroll: recorded }),
      row({ staffId: "4", payroll: paid }),
    ]);
    assert.equal(badges.has("2"), false);
    assert.deepEqual(badges.get("3"), { label: "Masuk rekap gaji", variant: "info" });
    assert.deepEqual(badges.get("4"), { label: "Gaji dibayar 3 Nov", variant: "success" });
  });
});
