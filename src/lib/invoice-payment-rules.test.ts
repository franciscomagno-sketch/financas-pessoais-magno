import { describe, expect, it } from "vitest";
import { validateInvoicePayment } from "./invoice-payment-rules";

describe("validateInvoicePayment", () => {
  const accounts = [
    { id: "checking", active: true, balanceCents: 10_000 },
    { id: "wallet", active: true, balanceCents: 2_500 },
    { id: "inactive", active: false, balanceCents: 5_000 },
  ];

  it("validates a payment split across accounts and returns resulting balances", () => {
    const result = validateInvoicePayment(accounts, 3_500, [
      { accountId: "checking", amountCents: 3_000 },
      { accountId: "wallet", amountCents: 500 },
    ]);

    expect(result.valid).toBe(true);
    if (!result.valid) return;
    expect(result.totalCents).toBe(3_500);
    expect(result.accountDebits).toEqual(new Map([
      ["checking", 3_000],
      ["wallet", 500],
    ]));
    expect(result.accountBalancesAfter).toEqual(new Map([
      ["checking", 7_000],
      ["wallet", 2_000],
    ]));
  });

  it("aggregates multiple payment parts from the same account", () => {
    const result = validateInvoicePayment(accounts, 3_500, [
      { accountId: "checking", amountCents: 1_000 },
      { accountId: "checking", amountCents: 2_500 },
    ]);

    expect(result.valid).toBe(true);
    if (!result.valid) return;
    expect(result.accountDebits).toEqual(new Map([["checking", 3_500]]));
    expect(result.accountBalancesAfter).toEqual(new Map([["checking", 6_500]]));
  });

  it("rejects a total that does not match the payment parts", () => {
    expect(validateInvoicePayment(accounts, 2_000, [
      { accountId: "checking", amountCents: 1_500 },
    ])).toEqual({ valid: false, error: "total_mismatch" });
  });

  it("rejects invalid totals", () => {
    for (const total of [0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
      expect(validateInvoicePayment(accounts, total, [
        { accountId: "checking", amountCents: 100 },
      ])).toEqual({ valid: false, error: "invalid_total" });
    }
  });

  it("rejects a missing, empty, or oversized list of payment parts", () => {
    expect(validateInvoicePayment(accounts, 100, [])).toEqual({
      valid: false,
      error: "invalid_parts_count",
    });
    expect(validateInvoicePayment(accounts, 600, Array.from({ length: 6 }, () => ({
      accountId: "checking",
      amountCents: 100,
    })))).toEqual({ valid: false, error: "invalid_parts_count" });
  });

  it("rejects invalid part amounts", () => {
    for (const amountCents of [0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
      expect(validateInvoicePayment(accounts, 100, [
        { accountId: "checking", amountCents },
      ])).toEqual({ valid: false, error: "invalid_amount" });
    }
  });

  it("rejects payments that exceed an account balance", () => {
    expect(validateInvoicePayment(accounts, 2_501, [
      { accountId: "wallet", amountCents: 2_501 },
    ])).toEqual({ valid: false, error: "insufficient_funds" });
  });

  it("rejects inactive or unknown accounts", () => {
    expect(validateInvoicePayment(accounts, 100, [
      { accountId: "inactive", amountCents: 100 },
    ])).toEqual({ valid: false, error: "inactive_account" });
    expect(validateInvoicePayment(accounts, 100, [
      { accountId: "missing", amountCents: 100 },
    ])).toEqual({ valid: false, error: "invalid_account" });
  });
});
