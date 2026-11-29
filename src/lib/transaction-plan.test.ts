import { describe, expect, it } from "vitest";
import type { AccountAvailabilityRecord } from "./account-availability";
import type { AccountMovementInput } from "./account-movement-builder";
import { buildValidatedAccountTransactionPlan } from "./transaction-plan";

const accounts: AccountAvailabilityRecord[] = [
  { id: "cash", userId: "user-1", isActive: true, balanceCents: 1_000 },
  { id: "checking", userId: "user-1", isActive: true, balanceCents: 3_000 },
];

function buildPlan(transaction: AccountMovementInput) {
  return buildValidatedAccountTransactionPlan({ transaction, accounts });
}

describe("buildValidatedAccountTransactionPlan", () => {
  it("builds and validates an income credit", () => {
    const transaction: AccountMovementInput = {
      userId: "user-1",
      transactionId: "tx-income",
      amountCents: 500,
      type: "income",
      accountId: "cash",
    };

    const result = buildPlan(transaction);

    expect(result.movements).toEqual([
      {
        user_id: "user-1",
        transaction_id: "tx-income",
        movement_number: 1,
        account_id: "cash",
        direction: "credit",
        amount_cents: 500,
      },
    ]);
    expect(result.resultingBalanceCentsByAccountId).toEqual({ cash: 1_500, checking: 3_000 });
  });

  it("debits only the account-funded part of a mixed expense", () => {
    const transaction: AccountMovementInput = {
      userId: "user-1",
      transactionId: "tx-expense",
      amountCents: 1_000,
      type: "expense",
      parts: [
        { method: "account", targetId: "cash", cents: 400 },
        { method: "card", targetId: "card-1", cents: 600 },
      ],
    };

    const result = buildPlan(transaction);

    expect(result.movements).toHaveLength(1);
    expect(result.movements[0]).toMatchObject({
      movement_number: 1,
      account_id: "cash",
      direction: "debit",
      amount_cents: 400,
    });
    expect(result.resultingBalanceCentsByAccountId).toEqual({ cash: 600, checking: 3_000 });
  });

  it("validates both sides of a transfer and returns updated balances", () => {
    const transaction: AccountMovementInput = {
      userId: "user-1",
      transactionId: "tx-transfer",
      amountCents: 1_000,
      type: "transfer",
      sourceAccountId: "checking",
      destinationAccountId: "cash",
    };

    const result = buildPlan\transaction);

    expect(result.movements.map(({ account_id, direction }) => ({ account_id, direction }))).toEqual([
      { account_id: "checking", direction: "debit" },
      { account_id: "cash", direction: "credit" },
    ]);
    expect(result.resultingBalanceCentsByAccountId).toEqual({ cash: 2_000, checking: 2_000 });
  });

  it("rejects a debit that would overdraw the source account", () => {
    const transaction: AccountMovementInput = {
      userId: "user-1",
      transactionId: "tx-overdraw",
      amountCents: 3_001,
      type: "transfer",
      sourceAccountId: "checking",
      destinationAccountId: "cash",
    };

    expect(() => buildPlan(transaction)).toThrow("insufficient_account_balance");
  });

  it("rejects a transaction targeting another user's account", () => {
    const transaction: AccountMovementInput = {
      userId: "user-1",
      transactionId: "tx-foreign",
      amountCents: 100,
      type: "income",
      accountId: "cash",
    };
    const foreignAccounts: AccountAvailabilityRecord[] = [
      { id: "cash", userId: "user-2", isActive: true, balanceCents: 0 },
    ];

    expect(() =>
      buildValidatedAccountTransactionPlan({ transaction, accounts: foreignAccounts }),
    ).toThrow("account_not_owned_by_user");
  });

  it("does not mutate the supplied account balances", () => {
    const startingAccounts = accounts.map((account) => ({ ...account }));
    const transaction: AccountMovementInput = {
      userId: "user-1",
      transactionId: "tx-pure",
      amountCents: 250,
      type: "income",
      accountId: "cash",
    };

    buildPlan(transaction);

    expect(accounts).toEqual(startingAccounts);
  });
});
