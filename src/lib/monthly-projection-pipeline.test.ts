import { describe, expect, it } from "vitest";
import { projectMonthlyEvents } from "./monthly-projection-pipeline";
import type { MonthlyProjectionPipelineInput } from "./monthly-projection-pipeline";

function makeInput(): MonthlyProjectionPipelineInput {
  return {
    accounts: [{ accountId: "checking", balanceCents: 10_000 }],
    futureEvents: [
      {
        id: "income-1",
        date: "2026-12-01",
        amountCents: 5_000,
        type: "income",
        accountId: "checking",
      },
    ],
    recurringDebits: [
      {
        id: "recurring-1",
        accountId: "checking",
        dueDate: "2026-12-02",
        amountCents: 2_000,
      },
    ],
    cardInstallments: [
      {
        purchaseId: "purchase-1",
        cardId: "card-1",
        installmentNumber: 1,
        installmentCount: 3,
        invoiceMonth: "2026-12",
        amountCents: 3_000,
        description: "Compra parcelada (1/3)",
      },
    ],
    startMonth: "2026-12",
    monthCount: 2,
  };
}

describe("projectMonthlyEvents", () => {
  it("combines events and calculates the monthly account and card totals", () => {
    const result = projectMonthlyEvents(makeInput());

    expect(result.valid).toBe(true);
    if (!result.valid) return;

    expect(result.months[0]).toMatchObject({
      month: "2026-12",
      balances: [{ accountId: "checking", balanceCents: 13_000 }],
      incomeCents: 5_000,
      accountExpenseCents: 2_000,
      cardInstallmentCents: 3_000,
      totalExpenseCents: 5_000,
      invoicePaymentCents: 0,
    });
    expect(result.events.map((event) => event.date)).toEqual([
      "2026-12-01",
      "2026-12-01",
      "2026-12-02",
    ]);
  });

  it("rejects duplicate event IDs across sources", () => {
    const base = makeInput();
    const input: MonthlyProjectionPipelineInput = {
      ...base,
      recurringDebits: base.recurringDebits.map((debit) => ({
        ...debit,
        id: "income-1",
      })),
    };

    expect(projectMonthlyEvents(input)).toEqual({
      valid: false,
      error: "duplicate_event_id",
    });
  });

  it("propagates insufficient funds from the monthly projection", () => {
    const base = makeInput();
    const input: MonthlyProjectionPipelineInput = {
      ...base,
      futureEvents: [],
      accounts: base.accounts.map((account) => ({
        ...account,
        balanceCents: 1_000,
      })),
    };

    expect(projectMonthlyEvents(input)).toEqual({
      valid: false,
      error: "insufficient_funds",
    });
  });

  it("does not mutate any source arrays or records", () => {
    const input = makeInput();
    const original = structuredClone(input);

    projectMonthlyEvents(input);

    expect(input).toEqual(original);
  });
});
