import { describe, expect, it } from "vitest";
import {
  projectMonthlyBalances,
  type ProjectionAccount,
  type ProjectionEvent,
} from "./projection-rules";

const accounts: ProjectionAccount[] = [
  { accountId: "a", balanceCents: 10_000 },
  { accountId: "b", balanceCents: 2_000 },
];
const ev = (
  id: string,
  date: string,
  type: ProjectionEvent["type"],
  amountCents: number,
  extra: Partial<ProjectionEvent> = {},
): ProjectionEvent => ({ id, date, type, amountCents, ...extra });

describe("projectMonthlyBalances", () => {
  it("projects account events, card installments and invoice payments by month", () => {
    const result = projectMonthlyBalances(
      accounts,
      [
        ev("i", "2026-01-02", "income", 500, { accountId: "a" }),
        ev("e", "2026-01-03", "expense", 1_000, { accountId: "a" }),
        ev("p", "2026-01-04", "invoice_payment", 300, { accountId: "a" }),
        ev("t", "2026-01-05", "transfer", 200, {
          fromAccountId: "a",
          toAccountId: "b",
        }),
        ev("c", "2026-01-06", "card_installment", 700, { cardId: "visa" }),
        ev("f", "2026-02-01", "income", 100, { accountId: "b" }),
      ],
      "2026-01",
      2,
    );
    expect(result.valid).toBe(true);
    if (!result.valid) return;
    expect(result.months[0]).toMatchObject({
      month: "2026-01",
      incomeCents: 500,
      accountExpenseCents: 1_000,
      cardInstallmentCents: 700,
      totalExpenseCents: 1_700,
      invoicePaymentCents: 300,
    });
    expect(result.months[0].balances).toEqual([
      { accountId: "a", balanceCents: 9_000 },
      { accountId: "b", balanceCents: 2_200 },
    ]);
    expect(result.months[1].balances[1].balanceCents).toBe(2_300);
  });

  it("rejects insufficient funds, duplicate IDs and invalid inputs", () => {
    expect(
      projectMonthlyBalances(
        accounts,
        [ev("x", "2026-01-01", "expense", 10_001, { accountId: "a" })],
        "2026-01",
        1,
      ),
    ).toEqual({ valid: false, error: "insufficient_funds" });
    const duplicate = ev("d", "2026-01-01", "income", 1, { accountId: "a" });
    expect(projectMonthlyBalances(accounts, [duplicate, duplicate], "2026-01", 1)).toEqual({
      valid: false,
      error: "duplicate_event_id",
    });
    expect(projectMonthlyBalances(accounts, [], "2026-13", 1)).toEqual({
      valid: false,
      error: "invalid_input",
    });
  });

  it("rejects unsafe amounts, balances and aggregate totals", () => {
    const max = Number.MAX_SAFE_INTEGER;
    expect(
      projectMonthlyBalances(
        accounts,
        [
          ev("x", "2026-01-01", "income", max, { accountId: "a" }),
          ev("y", "2026-01-02", "income", 1, { accountId: "a" }),
        ],
        "2026-01",
        1,
      ),
    ).toEqual({ valid: false, error: "invalid_amount" });
    expect(
      projectMonthlyBalances(
        [{ accountId: "a", balanceCents: max }],
        [ev("x", "2026-01-01", "income", 1, { accountId: "a" })],
        "2026-01",
        1,
      ),
    ).toEqual({ valid: false, error: "invalid_amount" });
  });
});
