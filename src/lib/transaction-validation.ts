import { validatePaymentSplit, type PaymentPart } from "./payment-split";

export interface TransactionDraftInput {
  kind: "income" | "expense";
  amountCents: number;
  date: string;
  description: string;
  categoryId?: string | null;
  paymentParts?: PaymentPart[];
}

export type TransactionValidationError =
  | "invalid_kind"
  | "invalid_amount"
  | "invalid_date"
  | "invalid_description"
  | "invalid_category"
  | "payment_parts_required"
  | "payment_parts_not_allowed"
  | "invalid_payment_split";

/** Validates a draft only; it does not persist data or change balances. */
export function validateTransactionDraft(input: TransactionDraftInput): void {
  if (input.kind !== "income" && input.kind !== "expense") {
    throw new Error("invalid_kind" satisfies TransactionValidationError);
  }
  if (!Number.isSafeInteger(input.amountCents) || input.amountCents <= 0) {
    throw new Error("invalid_amount" satisfies TransactionValidationError);
  }
  if (!isCalendarDate(input.date)) {
    throw new Error("invalid_date" satisfies TransactionValidationError);
  }
  if (typeof input.description !== "string" || !input.description.trim()) {
    throw new Error("invalid_description" satisfies TransactionValidationError);
  }
  if (typeof input.categoryId !== "string" || !input.categoryId.trim()) {
    throw new Error("invalid_category" satisfies TransactionValidationError);
  }

  const parts: unknown = input.paymentParts;
  if (input.kind === "income") {
    if (parts !== undefined && (!Array.isArray(parts) || parts.length > 0)) {
      throw new Error("payment_parts_not_allowed" satisfies TransactionValidationError);
    }
    return;
  }

  if (!Array.isArray(parts) || parts.length === 0) {
    throw new Error("payment_parts_required" satisfies TransactionValidationError);
  }
  try {
    validatePaymentSplit(input.amountCents, parts as PaymentPart[]);
  } catch {
    throw new Error("invalid_payment_split" satisfies TransactionValidationError);
  }
}

function isCalendarDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}
