import { describe, expect, it } from "vitest";
import { buildAccountMovements } from "./account-movement-builder";

describe("buildAccountMovements", () => {
  const common = { userId: "user-1", transactionId: "transaction-1", amountCents: 1_250 };

  it.each(["income", "opening_balance"] as const)("creates one credit movement for %s", (type) => {
    expect(buildAccountMovements({ ...common, type, accountId: "account-1" })).toEqual([
      {
        user_id: "user-1",
        transaction_id: "transaction-1",
        movement_number: 1,
        account_id: "account-1",
        direction: "credit",
        amount_cents: 1_250,
      },
    ]);
  });

  it("creates account debits for account-paid expense parts and omits card parts", () => {
    const result = buildAccountMovements({
      ...common,
      type: "expense",
      parts: [
        { method: "account", targetId: "account-a", cents: 500 },
        { method: "card", targetId: "card-1", cents: 400 },
        { method: "account", targetId: "account-b", cents: 350 },
      ],
    });

    expect(result).toEqual([
      {
        user_id: "user-1",
        transaction_id: "transaction-1",
        movement_number: 1,
        account_id: "account-a",
        direction: "debit",
        amount_cents: 500,
      },
      {
        user_id: "user-1",
        transaction_id: "transaction-1",
        movement_number: 3,
        account_id: "account-b",
        direction: "debit",
        amount_cents: 350,
      },
    ]);
  });

  it("creates matching debit and credit movements for a transfer", () => {
    const result = buildAccountMovements({
      ...common,
      type: "transfer",
      sourceAccountId: "source",
      destinationAccountId: "destination",
    });

    expect(result.map(({ account_id, direction, amount_cents, movement_number }) => ({
      account_id,
      direction,
      amount_cents,
      movement_number,
    }))).toEqual([
      { account_id: "source", direction: "debit", amount_cents: 1_250, movement_number: 1 },
      { account_id: "destination", direction: "credit", amount_cents: 1_250, movement_number: 2 },
    ]);
  });

  it.each([
    { direction: "credit" as const },
    { direction: "debit" as const },
  ])("preserves $direction adjustment direction", ({ direction }) => {
    const [movement] = buildAccountMovements({
      ...common,
      type: "adjustment",
      accountId: "account-1",
      direction,
    });
    expect(movement).toMatchObject({ direction, amount_cents: 1_250, account_id: "account-1" });
  });

  it("splits a card payment across accounts while keeping the total exact", () => {
    const result = buildAccountMovements({
      ...common,
      type: "card_payment",
      allocations: [
        { accountId: "account-a", amountCents: 500 },
        { accountId: "account-b", amountCents: 750 },
      ],
    });
    expect(result.map(({ account_id, direction, amount_cents, movement_number }) => ({
      account_id,
      direction,
      amount_cents,
      movement_number: movement_number,
    }))).toEqual([
      { account_id: "account-a", direction: "debit", amount_cents: 500, movement_number: 1 },
      { account_id: "account-b", direction: "debit", amount_cents: 750, movement_number: 2 },
    ]);
  });

  it.each([
    ["transfer_accounts_must_differ", { type: "transfer", sourceAccountId: "same", destinationAccountId: "same" }],
    ["card_payment_allocation_total_mismatch", { type: "card_payment", allocations: [{ accountId: "account-a", amountCents: 1 }] }],
    ["card_payment_allocation_required", { type: "card_payment", allocations: [] }],
  ] as const)("rejects invalid movement input (%s)", (error, input) => {
    expect(() => buildAccountMovements({ ...common, ...input } as Parameters<typeof buildAccountMovements>[0])).toThrow(error);
  });

  it("rejects missing identifiers and invalid amounts", () => {
    expect(() => buildAccountMovements({ ...common, userId: "", type: "income", accountId: "account-1" })).toThrow("user_id_required");
    expect(() => buildAccountMovements({ ...common, transactionId: "", type: "income", accountId: "account-1" })).toThrow("transaction_id_required");
    expect(() => buildAccountMovements({ ...common, amountCents: 0, type: "income", accountId: "account-1" })).toThrow("invalid_transaction_amount");
  });
});
