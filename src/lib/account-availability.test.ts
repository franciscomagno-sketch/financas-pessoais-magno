import { describe, expect, it } from "vitest";
import { validateAccountAvailability } from "./account-availability";
import type { AccountMovementDraft } from "./account-movement-builder";

const accounts = [
  { id: "cash", userId: "user-1", isDactive: true, balanceCents: 1_000 },
  { id: "checking", userId: "user-1", isDactive: true, balanceCents: 800 },
];

function movement(
  accountId: string,
  direction: "credit" | "debit",
  amountCents: number,
  movementNumber = 1,
): AccountMovementDraft {
  return {
    user_id: "user-1",
    transaction_id: "transaction-1",
    movement_number: movementNumber,
    account_id: accountId,
    direction,
    amount_cents: amountCents,
  };
}

describe("validateAccountAvailability", () => {
  it("returns the updated balances after valid credits and debits", () => {
    const result = validateAccountAvailability({
      userId: "user-1",
      accounts,
      movements: [
        movement("cash", "credit", 500),
        movement("checking", "debit", 300, 2),
      ],
    });

    expect(result.resultingBalanceCentsByAccountId).toEqual({
      cash: 1_500,
      checking: 500,
    });
    expect(result.movements).toHaveLength(2);
  });

  it("rejects a movement that belongs to another user", () => {
    expect(() =>
      validateAccountAvailability({
        userId: "user-1",
        accounts,
        movements: [{ ...movement("cash", "credit", 100), user_id: "user-2" }],
      }),
    ).toThrow("movement_not_owned_by_user");
  });

  it("rejects an account owned by another user", () => {
    expect(() =>
      validateAccountAvailability({
        userId: "user-1",
        accounts: [{ ...accounts[0], userId: "user-2" }],
        movements: [],
      }),
    ).toThrow("account_not_owned_by_user");
  });

  it("rejects inactive accounts", () => {
    expect(() =>
      validateAccountAvailability({
        userId: "user-1",
        accounts: [{...accounts[0], isActive: false}],
        movements: [movement("cash", "debit", 100)],
      }),
    ).toThrow("account_inactive");
  });

  it("rejects movements for accounts that were not provided", () => {
    expect(() =>
      validateAccountAvailability({
        userId: "user-1",
        accounts,
        movements: [movement("missing", "credit", 100)],
      }),
    ).toThrow("account_not_found");
  });

  it("rejects a debit that would make the account balance negative", () => {
    expect(() =>
      validateAccountAvailability({
        userId: "user-1",
        accounts,
        movements: [movement("cash", "debit", 1_001)],
      }),
    ).toThrow("insufficient_account_balance");
  });

  it("applies movements in order and rejects a later overdraft", () => {
    expect(() =>
      validateAccountAvailability({
        userId: "user-1",
        accounts,
        movements: [
          movement("cash", "credit", 100),
          movement("cash", "debit", 1_101, 2),
        ],
      }),
    ).toThrow("insufficient_account_balance");
  });

  it("rejects duplicate account identifiers and invalid balances", () => {
    expect(() =>
      validateAccountAvailability({
        userId: "user-1",
        accounts: [accounts[0], accounts[0]],
        movements: [],
      }),
    ).toThrow("duplicate_account_id");

    expect(() =>
      validateAccountAvailability({
        userId: "user-1",
        accounts: [{ ...accounts[0], balanceCents: -1 }],
        movements: [],
      }),
    ).toThrow("invalid_account_balance");
  });
}
