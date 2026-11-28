import { describe, expect, it } from "vitest";
import { calculateAccountBalance, type AccountMovement } from "./account-balance";

describe("calculateAccountBalance", () => {
  it("sums posted credits and debits across supported movement kinds", () => {
    const movements: AccountMovement[] = [
      { kind: "opening_balance", amountCents: 10_000, status: "posted", direction: "credit" },
      { kind: "income", amountCents: 5_000, status: "posted" },
      { kind: "expense", amountCents: 1_250, status: "posted" },
      { kind: "transfer_in", amountCents: 300, status: "posted" },
      { kind: "transfer_out", amountCents: 400, status: "posted" },
      { kind: "card_payment", amountCents: 200, status: "posted" },
      { kind: "adjustment", amountCents: 50, status: "posted", direction: "credit" },
      { kind: "adjustment", amountCents: 100, status: "posted", direction: "debit" },
    ];

    expect(calculateAccountBalance(movements)).toBe(13_400);
  });

  it("excludes pending movements from the current balance", () => {
    const movements: AccountMovement[] = [
      { kind: "income", amountCents: 2_500, status: "posted" },
      { kind: "expense", amountCents: 1_000, status: "pending" },
      { kind: "income", amountCents: 7_000, status: "pending" },
    ];

    expect(calculateAccountBalance(movements)).toBe(2_500);
  });

  it.each([0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1])(
    "rejects invalid movement amount %s",
    (amountCents) => {
      const movements = [
        { kind: "income", amountCents, status: "posted" },
      ] as AccountMovement[];

      expect(() => calculateAccountBalance(movements)).toThrow(
        "invalid_movement_amount",
      );
    },
  );

  it("requires a valid direction for opening balances and adjustments", () => {
    const movement = {
      kind: "opening_balance",
      amountCents: 100,
      status: "posted",
    } as AccountMovement;

    expect(() => calculateAccountBalance([movement])).toThrow(
      "movement_direction_required",
    );
  });

  it("rejects a direction on movement kinds that do not use one", () => {
    const movement: AccountMovement = {
      kind: "income",
      amountCents: 100,
      status: "posted",
      direction: "credit",
    };

    expect(() => calculateAccountBalance([movement])).toThrow(
      "movement_direction_not_allowed",
    );
  });

  it("rejects unsupported movement kinds and statuses", () => {
    const invalidKind = {
      kind: "unknown",
      amountCents: 100,
      status: "posted",
    } as unknown as AccountMovement;
    const invalidStatus = {
      kind: "income",
      amountCents: 100,
      status: "scheduled",
    } as unknown as AccountMovement;

    expect(() => calculateAccountBalance([invalidKind])).toThrow(
      "invalid_movement_kind",
    );
    expect(() => calculateAccountBalance([invalidStatus])).toThrow(
      "invalid_movement_status",
    );
  });

  it("rejects a balance that exceeds the safe integer range", () => {
    const movements: AccountMovement[] = [
      { kind: "income", amountCents: Number.MAX_SAFE_INTEGER, status: "posted" },
      { kind: "income", amountCents: 1, status: "posted" },
    ];

    expect(() => calculateAccountBalance(movements)).toThrow("balance_overflow");
  });
});
