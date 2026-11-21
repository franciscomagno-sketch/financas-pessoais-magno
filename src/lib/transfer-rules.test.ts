import { describe, expect, it } from "vitest";
import { validateTransfer } from "./transfer-rules";
import type { TransferAccount } from "./transfer-rules";

const accounts: TransferAccount[] = [
  { id: "checking", active: true, balanceCents: 10_000 },
  { id: "wallet", active: true, balanceCents: 2_500 },
  { id: "inactive", active: false, balanceCents: 5_000 },
];

describe("validateTransfer", () => {
  it("validates a transfer and returns both resulting balances", () => {
    expect(validateTransfer(accounts, "checking", "wallet", 3_000)).toEqual({
      valid: true,
      amountCents: 3_000,
      sourceBalanceAfterCents: 7_000,
      destinationBalanceAfterCents: 5_500,
    });
  });

  it("rejects invalid or identical account identifiers", () => {
    expect(validateTransfer(accounts, " ", "wallet", 100)).toEqual({
      valid: false,
      error: "invalid_account",
    });
    expect(validateTransfer(accounts, "checking", "checking", 100)).toEqual({
      valid: false,
      error: "same_account",
    });
    expect(validateTransfer(accounts, "missing", "wallet", 100)).toEqual({
      valid: false,
      error: "invalid_account",
    });
  });

  it("rejects inactive accounts", () => {
    expect(validateTransfer(accounts, "checking", "inactive", 100)).toEqual({
      valid: false,
      error: "inactive_account",
    });
  });

  it("rejects amounts that are not positive safe integers in cents", () => {
    for (const amount of [0, -1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1]) {
      expect(validateTransfer(accounts, "checking", "wallet", amount)).toEqual({
        valid: false,
        error: "invalid_amount",
      });
    }
  });

  it("rejects insufficient funds without allowing the source to go negative", () => {
    expect(validateTransfer(accounts, "wallet", "checking", 2_501)).toEqual({
      valid: false,
      error: "insufficient_funds",
    });
  });

  it("rejects invalid account data, including duplicate identifiers and balances", () => {
    expect(
      validateTransfer(
        [
          { id: "checking", active: true, balanceCents: 10_000 },
          { id: "checking", active: true, balanceCents: 1_000 },
        ],
        "checking",
        "wallet",
        100,
      ),
    ).toEqual({ valid: false, error: "invalid_account" });

    expect(
      validateTransfer(
        [
          { id: "checking", active: true, balanceCents: -1 },
          { id: "wallet", active: true, balanceCents: 0 },
        ],
        "checking",
        "wallet",
        100,
      ),
    ).toEqual({ valid: false, error: "invalid_balance" });
  });
});