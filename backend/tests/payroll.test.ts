import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createPayroll,
  isQuarterMonth,
  monthRange,
  payrollPreview,
  payrollTotal,
  salaryDraft,
} from "../src/services/payroll.js";
import { payrollPreviewSchema, payrollSchema } from "../src/lib/validation.js";
import type { Actor } from "../src/lib/rules.js";

const setting = {
  baseSalary: 1_000_000,
  dailySalary: 25_000,
  fridayBonusAmount: 20_000,
  fridayBonusEnabled: true,
  quarterlyRewardAmount: 150_000,
  quarterlyRewardStartMonth: "2026-08",
  targetBonusAmount: 100_000,
  targetRevenue: 6_000_000,
};

test("draf gaji SCRUM-19: harian × hari kerja, target, kuartal, komisi", () => {
  const reached = salaryDraft(setting, "2026-10", 22, { omzet: 6_688_000, komisi: 600_800 });
  assert.equal(reached.dailySalary, 550_000);
  assert.equal(reached.targetReached, true);
  assert.equal(reached.targetBonusAmount, 100_000);
  assert.equal(reached.quarterlyReward, 150_000);
  assert.equal(reached.total, 1_000_000 + 550_000 + 20_000 + 100_000 + 150_000 + 600_800);

  const missed = salaryDraft({ ...setting, fridayBonusEnabled: false }, "2026-11", 20, {
    omzet: 5_999_999,
    komisi: 0,
  });
  assert.equal(missed.targetBonusAmount, 0);
  assert.equal(missed.quarterlyReward, 0);
  assert.equal(missed.total, 1_000_000 + 500_000);

  const noTarget = salaryDraft({ ...setting, targetRevenue: 0 }, "2026-10", 0, {
    omzet: 9_000_000,
    komisi: 0,
  });
  assert.equal(noTarget.targetBonusAmount, 0, "target 0 berarti tidak ada program bonus target");
});

test("bulan kuartal dihitung dari bulan mulai", () => {
  assert.equal(isQuarterMonth("2026-10", "2026-08"), true);
  assert.equal(isQuarterMonth("2027-01", "2026-08"), true);
  assert.equal(isQuarterMonth("2026-09", "2026-08"), false);
  assert.equal(isQuarterMonth("2026-07", "2026-08"), false);
  assert.equal(isQuarterMonth("2026-10", null), false);
});

test("total gaji dalam sen dan rentang bulan WIB", () => {
  assert.equal(
    payrollTotal({
      baseSalary: 0.1,
      dailySalary: 0.2,
      fridayBonusEnabled: false,
      fridayBonusAmount: 999,
      quarterlyReward: 0,
      targetBonusAmount: 0,
      bonuses: [{ amount: 0.1 }],
      deductions: [{ amount: 0.05 }],
    }),
    0.35,
  );
  const { start, end } = monthRange("2026-12");
  assert.equal(start.toISOString(), "2026-12-01T00:00:00.000Z");
  assert.equal(end.toISOString(), "2027-01-01T00:00:00.000Z");
});

test("rekap gaji menolak akses tanpa admin dan input tidak valid", async () => {
  await assert.rejects(() => payrollPreview(null as unknown as Actor, { month: "2026-10" }), {
    status: 401,
  });
  await assert.rejects(
    () => createPayroll(null as unknown as Actor, { staffId: "2", month: "2026-10", workDays: 1 }),
    { status: 401 },
  );
  assert.equal(payrollPreviewSchema.safeParse({ month: "2026-13" }).success, false);
  assert.equal(
    payrollSchema.safeParse({ staffId: "2", month: "2026-10", workDays: 32 }).success,
    false,
  );
  assert.equal(
    payrollSchema.safeParse({ staffId: "2", month: "2026-10", workDays: 20, baseSalary: 1 })
      .success,
    false,
    "nominal gaji tidak lagi dikirim klien",
  );
});
