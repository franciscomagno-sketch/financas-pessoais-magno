import { describe, expect, it } from "vitest";
import { calculateAccountBalanceCents, validateSplitExpense } from "./finance";

describe("account balance", () => {
  it("applies credits and debits without double-counting card purchases", () => {
    expect(calculateAccountBalanceCents({ openingBalanceCents: 100000, incomeCents: 25000, accountExpensesCents: 12500, transfersInCents: 5000, transfersOutCents: 2500, cardPaymentsCents: 10000 })).toBe(105000);
  });
  it("rejects invalid cents and unsafe totals", () => {
    const base = { openingBalanceCents: 0, incomeCents: 0, accountExpensesCents: 0, transfersInCents: 0, transfersOutCents: 0, cardPaymentsCents: 0 };
    expect(() => calculateAccountBalanceCents({ ...base, incomeCents: -1 })).toThrow(TypeError);
    expect(() => calculateAccountBalanceCents({ ...base, openingBalanceCents: Number.MAX_SAFE_INTEGER, incomeCents: 1 })).toThrow(RangeError);
  });
});

describe("split expense", () => {
  it("accepts mixed payments, aggregating shares while counting expense once", () => {
    const r = validateSplitExpense(50000, [
      { method: "account", accountId: "checking", amountCents: 10000 },
      { method: "account", accountId: "wallet", amountCents: 20000 },
      { method: "card", cardId: "visa", amountCents: 20000 },
    ]);
    expect(r.valid).toBe(true);
    if (r.valid) {
      expect(r.expenseCents).toBe(50000);
      expect(r.accountDebits.get("checking")).toBe(10000);
      expect(r.accountDebits.get("wallet")).toBe(20000);
      expect(r.cardCharges.get("visa")).toBe(20000);
    }
  });
  it("requires exact sum and at most five positive payment parts", () => {
    expect(validateSplitExpense(100, [{ method: "account", accountId: "a", amountCents: 99 }])).toEqual({ valid: false, error: "sum_mismatch" });
    const six = Array.from({ length: 6 }, (_, n) => ({ method: "account" as const, accountId: String(n), amountCents: 1 }));
    expect(validateSplitExpense(6, six)).toEqual({ valid: false, error: "invalid_parts_count" });
  });
});
