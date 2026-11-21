import {
  validateAccountDebits,
  type AccountDebitPart,
  type AccountDebitError,
  type AccountForDebit,
} from "./account-rules";

export type InvoicePaymentPart = AccountDebitPart;

export type InvoicePaymentError =
  | "invalid_total"
  | "invalid_parts_count"
  | "invalid_amount"
  | "total_mismatch"
  | AccountDebitError;

export type InvoicePaymentResult =
  | {
      valid: true;
      totalCents: number;
      accountDebits: Map<string, number>;
      accountBalancesAfter: Map<string, number>;
    }
  | { valid: false; error: InvoicePaymentError };

/** Validates a manual invoice payment without recording or applying it. */
export function validateInvoicePayment(
  accounts: readonly AccountForDebit[],
  totalCents: number,
  parts: readonly InvoicePaymentPart[],
): InvoicePaymentResult {
  if (!Number.isSafeInteger(totalCents) || totalCents <= 0) {
    return { valid: false, error: "invalid_total" };
  }

  if (!Array.isArray(parts) || parts.length < 1 || parts.length > 5) {
    return { valid: false, error: "invalid_parts_count" };
  }

  let partsTotal = 0;
  for (const part of parts) {
    if (!part || !Number.isSafeInteger(part.amountCents) || part.amountCents <= 0) {
      return { valid: false, error: "invalid_amount" };
    }
    partsTotal += part.amountCents;
    if (!Number.isSafeInteger(partsTotal)) {
      return { valid: false, error: "invalid_amount" };
    }
  }

  if (partsTotal !== totalCents) {
    return { valid: false, error: "total_mismatch" };
  }

  const debitResult = validateAccountDebits(accounts, parts);
  if (!debitResult.valid) return debitResult;

  return {
    valid: true,
    totalCents,
    accountDebits: debitResult.debitsByAccount,
    accountBalancesAfter: debitResult.balancesAfter,
  };
}
