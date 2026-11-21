import { describe, expect, it } from "vitest";
import { validateIncome, type IncomeAccount } from "./income-rules";

const accounts: IncomeAccount[] = [
  { id: "checking", active: true, balanceCents: 12_500 },
];

describe("validateIncome", () => {
  it("accepts a positive manual income and returns the credited balance", () => {
    expect(validateIncome(accounts, "checking", 2_500)).toEqual({
      valid: true,
      incomeCents: 2_500,
      balanceAfterCents: 15_000,
    });
  });

  it("rejects a zero amount", () => {
    expect(validateIncome(accounts, "checking", 0)).toEqual({
      valid: false,
      error: "invalid_amount",
    });
  });

  it("rejects an account that does not exist", () => {
    expect(validateIncome(accounts, "missing", 1_000)).toEqual({
      valid: false,
      error: "invalid_account",
    });
  });
});
