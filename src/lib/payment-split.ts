export type PaymentMethod = "account" | "card";

export interface PaymentPart {
  method: PaymentMethod;
  targetId: string;
  cents: number;
}

export type PaymentSplitError =
  | "invalid_total"
  | "invalid_parts_count"
  | "invalid_payment_method"
  | "invalid_target"
  | "invalid_part_amount"
  | "invalid_total_split";

/** Validates an expense split without performing any persistence or balance changes. */
export function validatePaymentSplit(totalCents: number, parts: PaymentPart[]): void {
  if (!Number.isSafeInteger(totalCents) || totalCents <= 0) {
    throw new Error("invalid_total" satisfies PaymentSplitError);
  }
  if (!Array.isArray(parts) || parts.length < 1 || parts.length > 5) {
    throw new Error("invalid_parts_count" satisfies PaymentSplitError);
  }

  let sum = 0;
  for (const part of parts) {
    if (part.method !== "account" && part.method !== "card") {
      throw new Error("invalid_payment_method" satisfies PaymentSplitError);
    }
    if (typeof part.targetId !== "string" || !part.targetId.trim()) {
      throw new Error("invalid_target" satisfies PaymentSplitError);
    }
    if (!Number.isSafeInteger(part.cents) || part.cents <= 0) {
      throw new Error("invalid_part_amount" satisfies PaymentSplitError);
    }
    sum += part.cents;
    if (!Number.isSafeInteger(sum)) {
      throw new Error("invalid_part_amount" satisfies PaymentSplitError);
    }
  }

  if (sum !== totalCents) {
    throw new Error("invalid_total_split" satisfies PaymentSplitError);
  }
}
