import { describe, expect, it } from "vitest";
import { calculateBudgetReport, type BudgetActual, type BudgetPlan } from "./budget-rules";

const plans: BudgetPlan[] = [
  { id: "p-food", categoryId: "food", month: "2026-01", amountCents: 10000, accountId: "bank" },
  { id: "p-travel", categoryId: "travel", month: "2026-01", amountCents: 5000, accountId: "bank" },
];
const actuals: BudgetActual[] = [
  { categoryId: "food", month: "2026-01", amountCents: 12000, accountId: "bank" },
  { categoryId: "travel", month: "2026-01","amountCents": 2000, accountId: "bank" },
];
const allJanuary = { fromMonth: "2026-01", toMonth: "2026-01" };

describe("budget rules", () => {
  it("aggregates planned and actual amounts and computes remaining or exceeded values", () => {
    const result = calculateBudgetReport(plans, actuals, allJanuary);
    expect(result.valid).toBe(true);
    if (!result.valid) return;
    expect(result.items).toEqual([
      { month: "2026-01", categoryId: "food", accountId: "bank", plannedCents: 10000, actualCents: 12000, remainingCents: -2000, exceededCents: 2000 },
      { month: "2026-01", categoryId: "travel", accountId: "bank", plannedCents: 5000, actualCents: 2000, remainingCents: 3000, exceededCents: 0 },
    ]);
  });

  it("applies month, category, and account filters", () => {
    const result = calculateBudgetReport(
      [...plans, { id: "p-other", categoryId: "food", month: "2026-02", amountCents: 900, accountId: "cash" }],
      [...actuals, { categoryId: "food", month: "2026-02", amountCents: 400, accountId: "cash" }],
      { fromMonth: "2026-01", toMonth: "2026-02", categoryId: "food", accountId: "cash" },
    );
    expect(result.valid).toBe(true);
    if (!result.valid) return;
    expect(result.items).toEqual([
      { month: "2026-02", categoryId: "food", accountId: "cash", plannedCents: 900, actualCents: 400, remainingCents: 500, exceededCents: 0 },
    ]);
  });

  it("rejects duplicate plan IDs", () => {
    expect(calculateBudgetReport([...plans, { ...plans[0] }], actuals, allJanuary)).toEqual({
      valid: false,
      error: "duplicate_plan_id",
    });
  });

  it("rejects invalid entries and invalid month ranges", () => {
    expect(calculateBudgetReport([{ ...plans[0], amountCents: -1 }], [], allJanuary)).toEqual({
      valid: false,
      error: "invalid_data",
    });
    expect(calculateBudgetReport(plans, actuals, { fromMonth: "2026-02", toMonth: "2026-01" }).toEqual({
      valid: false,
      error: "invalid_month_range",
    });
  });

  it("rejects totals that exceed the safe integer range", () => {
    const largePlans: BudgetPlan[] = [
      { id: "p1", categoryId: "food", month: "2026-01", amountCents: Number.MAX_SAFE_INTEGER },
      { id: "p2", categoryId: "food", month: "2026-01", amountCents: 1 },
    ];
    expect(calculateBudgetReport(largePlans, [], allJanuary)).toEqual({
      valid: false,
      error: "unsafe_total",
    });
  });

  it("does not mutate input arrays or entries", () => {
    const plansBefore = plans.map((row) => ({ ...row }));
    const actualsBefore = actuals.map((row) => ({ ...row }));
    calculateBudgetReport(plans, actuals, allJanuary);
    expect(plans).toEqual(plansBefore);
    expect(actuals).toEqual(actualsBefore);
  });
});
