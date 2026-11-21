import { describe, expect, it } from "vitest";
import {
  validateExpense,
  type ExpenseCard,
  type ExpensePart,
} from "./expense-rules";
import type { AccountForDebit } from "./account-rules";

const accounts: AccountForDebit[] = [
  { id: "checking", active: true, balanceCents: 10_000 },
  { id: "wallet", active: true, balanceCents: 2_500 },
  { id: "inactive", active: false, balanceCents: 5_000 },
];

const cards: ExpenseCard[] = [
  { id: "visa", active: true, availableLimitCents: 8_000 },
  { id: "blocked", active: false, availableLimitCents: 5_000 },
];

const parts: ExpensePart[] = [
  { method: "account", accountId: "checking", amountCents: 3_000 },
  { method: "card", cardId: "visa", amountCents: 2_000 },
];

describe("validateExpense", () => {
  it("validates a split expense and returns account and card impacts", () => {
    const result = validateExpense(accounts, cards, 5_000, parts);

    expect(result.valid).toBe(true);
    if (!result.valid) return;
    expect(result.totalCents).toBe(5_000);
    expect(result.accountDebits).toEqual(new Map([["checking", 3_000]]));
    expect(result.accountBalancesAfter).toEqual(new Map([["checking", 7_000]]));
    expect(result.cardCharges).toEqual(new Map([["visa", 2_000]]));
    expect(result.cardAvailableAfter).toEqual(new Map([["visa", 6_000]]));
  });

  it("aggregates multiple parts charged to the same account and card", () => {
    const result = validateExpense(accounts, cards, 5_000, [
      { method: "account", accountId: "checking", amountCents: 1_000 },
      { method: "account", accountId: "checking", amountCents: 1_000 },
      { method: "card", cardId: "visa", amountCents: 1_500 },
      { method: "card", cardId: "visa", amountCents: 1_500 },
    ]);

    expect(result.valid).toBe(true);
    if (!result.valid) return;
    expect(result.accountDebits.get("checking")).toBe(2_000);
    expect(result.accountBalancesAfter.get("checking")).toBe(8_000);
    expect(result.cardCharges.get("visa")).toBe(3_000);
    expect(result.cardAvailableAfter.get("visa")).toBe(5_000);
  });

  it("rejects an invalid total, a mismatched total, and an invalid part count", () => {
    expect(validateExpense(accounts, cards, 0, parts)).toEqual({
      valid: false,
      error: "invalid_total",
    });
    expect(validateExpense(accounts, cards, 5_001, parts)).toEqual({
      valid: false,
      error: "total_mismatch",
    });
    expect(validateExpense(accounts, cards, 5_000, [])).toEqual({
      valid: false,
      error: "invalid_parts_count",
    });

    const tooManyParts: ExpensePart[] = Array.from(
      { length: 6 },
      (): ExpensePart => ({
        method: "account",
        accountId: "checking",
        amountCents: 1,
      }),
    );
    expect(validateExpense(accounts, cards, 6, tooManyParts)).toEqual({
      valid: false,
      error: "invalid_parts_count",
    });
  });

  it("rejects invalid amounts", () => {
    expect(
      validateExpense(accounts, cards, 100, [
        { method: "account", accountId: "checking", amountCents: 0 },
      ]),
    ).toEqual({ valid: false, error: "invalid_amount" });
  });

  it("rejects missing, inactive, and underfunded accounts", () => {
    expect(
      validateExpense(accounts, cards, 100, [
        { method: "account", accountId: "missing", amountCents: 100 },
      ]),
    ).toEqual({ valid: false, error: "invalid_account" });
    expect(
      validateExpense(accounts, cards, 100, [
        { method: "account", accountId: "inactive", amountCents: 100 },
      ]),
    ).toEqual({ valid: false, error: "inactive_account" });
    expect(
      validateExpense(accounts, cards, 2_501, [
        { method: "account", accountId: "wallet", amountCents: 2_501 },
      ]),
    ).toEqual({ valid: false, error: "insufficient_funds" });
  });

  it("rejects missing, inactive, invalid-limit, and over-limit cards", () => {
    expect(
      validateExpense(accounts, cards, 100, [
        { method: "card", cardId: "missing", amountCents: 100 },
      ]),
    ).toEqual({ valid: false, error: "invalid_card" });
    expect(
      validateExpense(accounts, cards, 100, [
        { method: "card", cardId: "blocked", amountCents: 100 },
      ]),
    ).toEqual({ valid: false, error: "inactive_card" });
    expect(
      validateExpense(
        accounts,
        [{ id: "bad", active: true, availableLimitCents: -1 }],
        100,
        [{ method: "card", cardId: "bad", amountCents: 100 }],
      ),
    ).toEqual({ valid: false, error: "invalid_available_limit" });
    expect(
      validateExpense(accounts, cards, 8_001, [
        { method: "card", cardId: "visa", amountCents: 8_001 },
      ]),
    ).toEqual({ valid: false, error: "card_limit_exceeded" });
  });
});
