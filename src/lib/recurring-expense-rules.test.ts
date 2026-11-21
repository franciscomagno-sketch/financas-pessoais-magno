import { describe, expect, it } from "vitest";
import {
  listMonthlyOccurrenceDates,
  monthlyOccurrenceDate,
  retryPendingRecurringDebits,
  type AccountBalance,
  type PendingRecurringDebit,
} from "./recurring-expense-rules";

describe("monthlyOccurrenceDate", () => {
  it("clamps a missing day to the last day of the month", () => {
    expect(monthlyOccurrenceDate("2026-01", 31)).toBe("2026-01-31");
    expect(monthlyOccurrenceDate("2026-04", 31)).toBe("2026-04-30");
    expect(monthlyOccurrenceDate("2026-02", 31)).toBe("2026-02-28");
    expect(monthlyOccurrenceDate("2024-02", 31)).toBe("2024-02-29");
  });

  it("rejects invalid months and days", () => {
    expect(() => monthlyOccurrenceDate("2026-13", 10)).toThrow(RangeError);
    expect(() => monthlyOccurrenceDate("2026-02", 0)).toThrow(RangeError);
    expect(() => monthlyOccurrenceDate("2026-02", 32)).toThrow(RangeError);
    expect(() => monthlyOccurrenceDate("2026-2", 10)).toThrow(RangeError);
  });
});

describe("listMonthlyOccurrenceDates", () => {
  it("returns inclusive monthly dates across year boundaries", () => {
    expect(listMonthlyOccurrenceDates("2026-11", "2027-02", 31)).toEqual([
      "2026-11-30",
      "2026-12-31",
      "2027-01-31",
      "2027-02-28",
    ]);
  });

  it("keeps the requested day in each month instead of drifting after February", () => {
    expect(listMonthlyOccurrenceDates("2024-01", "2024-03", 31)).toEqual([
      "2024-01-31",
      "2024-02-29",
      "2024-03-31",
    ]);
  });

  it("rejects a range whose start month is after its end month", () => {
    expect(() => listMonthlyOccurrenceDates("2026-03", "2026-02", 15)).toThrow(
      RangeError,
    );
  });
});

describe("retryPendingRecurringDebits", () => {
  const accounts: AccountBalance[] = [
    { accountId: "main", balanceCents: 1_000 },
    { accountId: "empty", balanceCents: 0 },
  ];
  const pending: PendingRecurringDebit[] = [
    { id: "newer", accountId: "main", dueDate: "2026-11-20", amountCents: 700 },
    { id: "future", accountId: "main", dueDate: "2026-11-22", amountCents: 100 },
    { id: "older", accountId: "main", dueDate: "2026-11-18", amountCents: 600 },
    { id: "too-large", accountId: "main", dueDate: "2026-11-19", amountCents: 500 },
    { id: "no-account", accountId: "missing", dueDate: "2026-11-17", amountCents: 50 },
    { id: "zero-balance", accountId: "empty", dueDate: "2026-11-16", amountCents: 1 },
  ];

  it("retries due items oldest-first, never overdraws, and returns updated balances", () => {
    const result = retryPendingRecurringDebits(pending, accounts, "2026-11-21");
    expect(result.processedIds).toEqual(["older"]);
    expect(result.remaining.map((item) => item.id)).toEqual([
      "zero-balance",
      "no-account",
      "too-large",
      "newer",
      "future",
    ]);
    expect(result.balances).toEqual([
      { accountId: "main", balanceCents: 400 },
      { accountId: "empty", balanceCents: 0 },
    ]);
  });

  it("retries the next oldest item after each successful debit", () => {
    const items: PendingRecurringDebit[] = [
      { id: "second", accountId: "main", dueDate: "2026-11-20", amountCents: 300 },
      { id: "first", accountId: "main", dueDate: "2026-11-19", amountCents: 400 },
    ];
    const result = retryPendingRecurringDebits(items, accounts, "2026-11-21");
    expect(result.processedIds).toEqual(["first", "second"]);
    expect(result.remaining).toEqual([]);
    expect(result.balances0[].balanceCents).toBe(300);
  });

  it("does not mutate the supplied pending items or accounts", () => {
    const pendingCopy = structuredClone(pending);
    const accountsCopy = structuredClone(accounts);
    retryPendingRecurringDebits(pending, accounts, "2026-11-21");
    expect(pending).toEqual(pendingCopy);
    expect(accounts).toEqual(accountsCopy);
  });

  it("rejects invalid dates and duplicate or negative account balances", () => {
    expect(() => retryPendingRecurringDebits([], accounts, "2026-02-30")).toThrow(
      RangeError,
    );
    expect(() =>
      retryPendingRecurringDebits([], [
        { accountId: "main", balanceCents: -1 },
      ], "2026-11-21"),
    ).toThrow(RangeError);
    expect(() =>
      retryPendingRecurringDebits([], [
        { accountId: "main", balanceCents: 0 },
        { accountId: "main", balanceCents: 0 },
      ], "2026-11-21"),
    ).toThrow(RangeError);
  });
});
