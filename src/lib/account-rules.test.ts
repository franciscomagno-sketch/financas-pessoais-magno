import { describe, expect, it } from "vitest";
import { validateAccountDebits } from "./account-rules";

describe("validateAccountDebits", () => {
  const accounts = [
    { id: "checking", active: true, balanceCents: 10_000 },
    { id: "wallet", active: true, balanceCents: 2_500 },
    { id: "inactive", active: false, balanceCents: 5_000 },
  ];

  it("validates split debits and returns resulting balances", () => {
    const result = validateAccountDebits(accounts, [
      { accountId: "checking", amountCents: 3_000 },
      { accountId: "wallet", amountCents: 500 },
    ]);

    expect(result.valid).toBe(true);
    if (!result.valid) return;
    expect(result.debitsByAccount).toEqual(new Map([
      ["checking", 3_000],
      ["wallet", 500],
    ]));
    expect(result.balancesAfter).toEqual(new Map([
      ["checking", 7_000],
      ["wallet", 2_000],
    ]));
  });

  it("aggregates multiple parts paid from the same account", () => {
    const result = validateAccountDebits(accounts, [
      { accountId: "checking", amountCents: 1_000 },
      { accountId: "checking", amountCents: 2_500 },
    ]);

    expect(result.valid).toBe(true);
    if (!result.valid) return;
    expect(result.debitsByAccount.get("checking")).toBe(3_500);
    expect(result.balancesAfter.get("checking")).toBe(6_500);
  });

  it("rejects a debit that would make an account negative", () => {
    const result = validateAccountDebits(accounts, [
      { accountId: "wallet", amountCents: 2_501 },
    ]);
    expect(result).toEqual({ valid: false, error: "insufficient_funds" });
  });

  it("rejects inactive and unknown accounts", () => {
    expect(validateAccountDebits(accounts, [
      { accountId: "inactive", amountCents: 100 },
    ])).toEqual({ valid: false, error: "inactive_account" });
    expect(validateAccountDebits(accounts, [
      { accountId: "missing", amountCents: 100 },
    ])).toEqual({ valid: false, error: "invalid_account" });
  });

  it("rejects invalid amounts and part counts", () => {
    expect(validateAccountDebits(accounts, [
      { accountId: "checking", amountCents: 0 },
    ])).toEqual({ valid: false, error: "invalid_amount" });
    expect(validateAccountDebits(accounts, [])).toEqual({
      valid: false,
      error: "invalid_parts_count",
    });
    expect(validateAccountDebits(accounts, Array.from({ length: 6 }, () => ({
      accountId: "checking",
      amountCents: 1,
    })))).toEqual({ valid: false, error: "invalid_parts_count" });
  });
});
