import { describe, expect, it } from "vitest";
import type { AccountAvailabilityRecord } from "./account-availability";
import type { AccountMovementInput } from "./account-movement-builder";
import { buildValidatedAccountTransactionPlan } from "./transaction-plan";

const accounts: AccountAvailabilityRecord[] = [
  { id: "cash", userId: "user-1", isActive: true, balanceCents: 1_000 },
  { id: "checking", userId: "user-1", isActive: true, balanceCents: 3_000 },
];
const plan = (transaction: AccountMovementInput) =>
  buildValidatedAccountTransactionPlan({ transaction, accounts });

describe("buildValidatedAccountTransactionPlan", () => {
  it("builds an income credit", () => {
    const result = plan({ userId: "user-1", transactionId: "income", amountCents: 500, type: "income", accountId: "cash" });
    expect(result.movements).toMatchObject([{ account_id: "cash", direction: "credit", amount_cents: 500 }]);
    expect(result.resultingBalanceCentsByAccountId).toEqual({ cash: 1_500, checking: 3_000 });
  });

  it("debits only the account part of a mixed expense", () => {
    const result = plan({ userId: "user-1", transactionId: "expense", amountCents: 1_000, type: "expense", parts: [
      { method: "account", targetId: "cash", cents: 400 },
      { method: "card", targetId: "card-1", cents: 600 },
    ] });
    expect(result.movements).toMatchObject([{ account_id: "cash", direction: "debit", amount_cents: 400 }]);
    expect(result.resultingBalanceCentsByAccountId).toEqual({ cash: 600, checking: 3_000 });
  });

  it("validates both sides of a transfer", () => {
    const result = plan({ userId: "user-1", transactionId: "transfer", amountCents: 1_000, type: "transfer", sourceAccountId: "checking", destinationAccountId: "cash" });
    expect(result.movements.map(({ account_id, direction }) => [account_id, direction])).toEqual([
      ["checking", "debit"], ["cash", "credit"],
    ]);
    expect(result.resultingBalanceCentsByAccountId).toEqual({ cash: 2_000, checking: 2_000 });
  });

  it("rejects a debit that would overdraw the source", () => {
    const transaction: AccountMovementInput = { userId: "user-1", transactionId: "overdraw", amountCents: 3_001, type: "transfer", sourceAccountId: "checking", destinationAccountId: "cash" };
    expect(() => plan(transaction)).toThrow("insufficient_account_balance");
  });

  it("rejects another user's account", () => {
    const transaction: AccountMovementInput = { userId: "user-1", transactionId: "foreign", amountCents: 100, type: "income", accountId: "cash" };
    const foreignAccounts: AccountAvailabilityRecord[] = [{ id: "cash", userId: "user-2", isActive: true, balanceCents: 0 }];
    expect(() => buildValidatedAccountTransactionPlan({ transaction, accounts: foreignAccounts })).toThrow("account_not_owned_by_user");
  });

  it("does not mutate supplied account balances", () => {
    const before = accounts.map((account) => ({ ...account }));
    plan({ userId: "user-1", transactionId: "pure", amountCents: 250, type: "income", accountId: "cash" });
    expect(accounts).toEqual(before);
  });
});
