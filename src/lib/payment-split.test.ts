import { describe, expect, it } from "vitest";
import { validatePaymentSplit, type PaymentPart } from "./payment-split";

const part = (method: PaymentPart["method"], targetId: string, cents: number): PaymentPart => ({
  method,
  targetId,
  cents,
});

describe("validatePaymentSplit", () => {
  it("accepts mixed account and card parts when they sum to the exact total", () => {
    expect(() =>
      validatePaymentSplit(10_000, [part("account", "checking-1", 4_000), part("card", "card-1", 6_000)]),
    ).not.toThrow();
  });

  it("accepts up to five parts", () => {
    expect(() =>
      validatePaymentSplit(500, [
        part("account", "a1", 100),
        part("account", "a2", 100),
        part("account", "a3", 100),
        part("card", "c1", 100),
        part("card", "c2", 100),
      ]),
    ).not.toThrow();
  });

  it("rejects zero totals and a part count outside one to five", () => {
    expect(() => validatePaymentSplit(0, [part("account", "a1", 1)])).toThrow("invalid_total");
    expect(() => validatePaymentSplit(100, [])).toThrow("invalid_parts_count");
    expect(() =>
      validatePaymentSplit(600, Array.from({ length: 6 }, (_, i) => part("account", `a${i}`, 100))),
    ).toThrow("invalid_parts_count");
  });

  it("rejects non-positive or non-integer cent amounts", () => {
    for (const cents of [0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
      expect(() => validatePaymentSplit(100, [part("account", "a1", cents)])).toThrow("invalid_part_amount");
    }
  });

  it("rejects invalid payment methods and blank targets", () => {
    expect(() => validatePaymentSplit(100, [part("cash" as PaymentPart["method"], "a1", 100)])).toThrow(
      "invalid_payment_method",
    );
    expect(() => validatePaymentSplit(100, [part("account", "   ", 100)])).toThrow("invalid_target");
  });

  it("rejects parts whose sum differs from the expense total", () => {
    expect(() =>
      validatePaymentSplit(500, [part("account", "a1", 200), part("card", "c1", 299)]),
    ).toThrow("invalid_total_split");
  });
});