import { describe, expect, it } from "vitest";
import type { AccountForDebit } from "./account-rules";
import type { ExpenseCard } from "./expense-rules";
import { validateInstallmentedExpense, type InstallmentedExpenseInput } from "./installment-expense-rules";

const accounts: AccountForDebit[] = [{ id: "bank", active: true, balanceCents: 10_000 }];
const cards: ExpenseCard[] = [{ id: "visa", active: true, availableLimitCents: 8_000 }];
const base: InstallmentedExpenseInput = {
  accounts, cards, totalCents: 5_000, purchaseMonth: "2026-10", description: "Compra",
  parts: [
    { method: "account", accountId: "bank", amountCents: 3_000 },
    { method: "card", cardId: "visa", amountCents: 2_000, installmentCount: 3, firstInvoiceMonth: "2026-11" },
  ],
};
const run = (overrides: Partial<InstallmentedExpenseInput> = {}) => validateInstallmentedExpense({ ...base, ...overrides });

describe("validateInstallmentedExpense", () => {
  it("validates total, checks limit, and projects split payment by month", () => {
    const r = run();
    expect(r.valid).toBe(true);
    if (!r.valid) return;
    expect(r.expense.totalCents).toBe(5_000);
    expect(r.totalCommittedCents).toBe(5_000);
    expect(r.expense.accountDebits).toEqual(new Map([["bank", 3_000]]));
    expect(r.cardInvoiceInstallments.map(x => [x.invoiceMonth, x.amountCents, x.description])).toEqual([
      ["2026-11", 667, "Compra (1/3)"], ["2026-12", 667, "Compra (2/3)"], ["2027-01", 666, "Compra (3/3)"],
    ]);
    expect(r.monthlyExpenseProjection).toEqual([
      { month: "2026-10", amountCents: 3_000 }, { month: "2026-11", amountCents: 667 },
      { month: "2026-12", amountCents: 667 }, { month: "2027-01", amountCents: 666 },
    ]);
  });
  it("combines account payment and first card installment in the same month", () => {
    const p: InstallmentedExpenseInput["parts"] = [
      { method: "account", accountId: "bank", amountCents: 1_000 },
      { method: "card", cardId: "visa", amountCents: 2_000, installmentCount: 2, firstInvoiceMonth: "2026-10" },
    ];
    const r = run({ totalCents: 3_000, parts: p });
    expect(r.valid && r.monthlyExpenseProjection).toEqual([
      { month: "2026-10", amountCents: 2_000 }, { month: "2026-11", amountCents: 1_000 },
    ]);
  });
  it("rejects invalid months, blank descriptions, count and invoice month", () => {
    expect(run({ purchaseMonth: "2026-13" })).toEqual({ valid: false, error: "invalid_purchase_month" });
    expect(run({ description: " " })).toEqual({ valid: false, error: "invalid_description" });
    const bad: InstallmentedExpenseInput["parts"] = [
      { method: "card", cardId: "visa", amountCents: 2_000, installmentCount: 0, firstInvoiceMonth: "2026-00" },
      { method: "account", accountId: "bank", amountCents: 3_000 },
    ];
    expect(run({ parts: bad })).toEqual({ valid: false, error: "invalid_installment_count" });
    const badMonth: InstallmentedExpenseInput["parts"] = [
      { method: "card", cardId: "visa", amountCents: 2_000, installmentCount: 2, firstInvoiceMonth: "2026-00" },
      { method: "account", accountId: "bank", amountCents: 3_000 },
    ];
    expect(run({ parts: badMonth })).toEqual({ valid: false, error: "invalid_invoice_month" });
  });
  it("rejects over-limit card purchases, insufficient funds and mismatched totals", () => {
    const card: InstallmentedExpenseInput["parts"] = [{ method: "card", cardId: "visa", amountCents: 8_001, installmentCount: 3, firstInvoiceMonth: "2026-11" }];
    expect(run({ totalCents: 8_001, parts: card })).toEqual({ valid: false, error: "card_limit_exceeded" });
    const debit: InstallmentedExpenseInput["parts"] = [{ method: "account", accountId: "bank", amountCents: 10_001 }];
    expect(run({ totalCents: 10_001, parts: debit })).toEqual({ valid: false, error: "insufficient_funds" });
    expect(run({ totalCents: 5_001 })).toEqual({ valid: false, error: "total_mismatch" });
  });
});
