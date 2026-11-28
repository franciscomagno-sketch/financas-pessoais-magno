import { describe, expect, it } from "vitest";
import {
  buildExpenseAccountMovements,
  type ExpenseLedgerStatus,
} from "./expense-ledger";
import type { PaymentPart } from "./payment-split";

describe("buildExpenseAccountMovements", () => {
  it("creates account debits and omits card-paid portions", () => {
    const parts: PaymentPart[] = [
      { method: "account", targetId: "checking-1", cents: 1_250 },
      { method: "card", targetId: "card-1", cents: 750 },
    ];

    expect(buildExpenseAccountMovements(2_000, parts, "posted")).toEqual([
      {
        accountId: "checking-1",
        kind: "expense",
        amountCents: 1_250,
        status: "posted",
      },
    ]);
  });

  it("preserves pending status for account portions", () => {
    const parts: PaymentPart[] = [
      { method: "account", targetId: "checking-1", cents: 600 },
      { method: "account", targetId: "cash-1", cents: 400 },
      { method: "card", targetId: "card-1", cents: 500 },
    ];

    expect(buildExpenseAccountMovements(1_500, parts, "pending")).toEqual([
      {
        accountId: "checking-1",
        kind: "expense",
        amountCents: 600,
        status: "pending",
      },
      {
        accountId: "cash-1",
        kind: "expense",
        amountCents: 400,
        status: "pending",
      },
    ]);
  });

  it("returns no account movements for a card-only expense", () => {
    const parts: PaymentPart[] = [
      { method: "card", targetId: "card-1", cents: 900 },
    ];

    expect(buildExpenseAccountMovements(900, parts, "posted")).toEqual([]);
  });

  it("rejects a split whose parts do not match the expense total", () => {
    const parts: PaymentPart[] = [
      { method: "account", targetId: "checking-1", cents: 800 },
    ];

    expect(() => buildExpenseAccountMovements(900, parts, "posted")).toThrow(
      "invalid_total_split",
    );
  });

  it("rejects unsupported movement statuses", () => {
    const unsupportedStatus = "cancelled" as ExpenseLedgerStatus;
    const parts: PaymentPart[] = [
      { method: "account", targetId: "checking-1", cents: 100 },
    ];

    expect(() =>
      buildExpenseAccountMovements(100, parts, unsupportedStatus),
    ).toThrow("invalid_movement_status");
  });
});
