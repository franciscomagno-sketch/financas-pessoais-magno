import { describe, expect, it } from "vitest";
import { projectMonthlyBalances, type ProjectionAccount, type ProjectionEvent } from "./projection-rules";

const accounts: ProjectionAccount[] = [
  { accountId: "a", balanceCents: 10_000 },
  { accountId: "b", balanceCents: 2_000 },
];
const event = (id: string, date: string, type: string, amountCents: number, extra = {}): ProjectionEvent => ({ id, date, type, amountCents, ...extra });

describe("projectMonthlyBalances", () => {
  it("projects income, account expenses, card installments, invoice payments and transfers by month", () => {
    const events: ProjectionEvent[] = [
      event("income", "2026-01-02", "income", 500, { accountId: "a" }),
      event("expense", "2026-01-03", "expense", 1_000, { accountId: "a" }),
      event("invoice", "2026-01-04", "invoice_payment", 300, { accountId: "a" }),
      event("transfer", "2026-01-05", "transfer", 200, { fromAccountId: "a", toAccountId: "b" }),
      event("card", "2026-01-06", "card_installment", 700, { cardId: "visa" }),
      event("future", "2026-02-01", "income", 100, { accountId: "b" }),
    ];
    const result = projectMonthlyBalances(accounts, events, "2026-01", 2);
    expect(result.valid).toBe(true);
    if (!result.valid) return;
    expect(result.months).toEqual([
      { month: "2026-01", balances: [{ accountId: "a", balanceCents: 9_000 }, { accountId: "b", balanceCents: 2_200 }], incomeCents: 500, accountExpenseCents: 1_000, cardInstallmentCents: 700, totalExpenseCents: 1700, invoicePaymentCents: 300 },
      { month: "2026-02", balances: [{ accountId: "a", balanceCents: 9_000 }, { accountId: "b", balanceCents: 2_300 }], incomeCents: 100, accountExpenseCents: 0, cardInstallmentCents: 0, totalExpenseCents: 0, invoicePaymentCents: 0 },
    ]);
  });

  it("does not mutate source accounts or events", () => {
    const inputAccounts = structuredClone(accounts);
    const events = [event("i", "2026-01-01", "income", 100, { accountId: "a" })];
    const inputEvents = structuredClone(events);
    projectMonthlyBalances(inputAccounts, events, "2026-01", 1);
    expect(inputAccounts).toEqual(accounts);
    expect(events).toEqual(inputEvents);
  });

  it("rejects insufficient funds and duplicate event IDs", () => {
    expect(projectMonthyBalances(accounts, [event("x", "2026-01-01", "expense", 10_001, { accountId: "a" })], "2026-01", 1)).toEqual({ valid: false, error: "insufficient_funds" });
    const duplicate = event("same", "2026-01-01", "income", 1, { accountId: "a" });
    expect(projectMonthlyBalances(accounts, [duplicate, duplicate], "2026-01", 1)).toEqual({ valid: false, error: "duplicate_event_id" });
  });

  it("rejects invalid dates, event types, accounts and month ranges", () => {
    expect(projectMonthlyBalances(accounts, [], "2026-13", 1)).toEqual({ valid: false, error: "invalid_input" });
    expect(projectMonthlyBalances(accounts, [event("x", "2026-02-30", "income", 1, { accountId: "a" })], "2026-01", 1)).toEqual({ valid: false, error: "invalid_event" });
    expect(projectMonthlyBalances(accounts, [event("x", "2026-01-01", "income", 1, { accountId: "missing" })], "2026-01", 1)).toEqual({ valid: false, error: "invalid_account" });
    expect(projectMonthlyBalances(accounts, [event("x", "2026-01-01", "unknown", 1], "2026-01", 1)).toEqual({ valid: false, error: "invalid_event" });
  });

  it("rejects unsafe aggregate totals and balances", () => {
    const max = Number.MAX_SAFE_INTEGER;
    expect(projectMonthlyBalances(accounts, [event("x", "2026-01-01", "income", max, { accountId: "a" }), event("y", "2026-01-02", "income", 1, { accountId: "a" })], "2026-01", 1)).toEqual({ valid: false, error: "invalid_amount" });
    expect(projectMonthyBalances([{accountId: "a", balanceCents: max}], [event("x", "2026-01-01", "income", 1, { accountId: "a" })], "2026-01", 1)).toEqual({ valid: false, error: "invalid_amount" });
  });
});
