import { validatePaymentSplit } from "./payment-split";
import type { PaymentPart } from "./payment-split";

export type ExpenseLedgerStatus = "posted" | "pending";

export interface ExpenseAccountMovement {
  accountId: string;
  kind: "expense";
  amountCents: number;
  status: ExpenseLedgerStatus;
}

/**
 * Converts the account-paid portions of a validated expense into account-ledger
 * movements. Card-paid portions are intentionally omitted because they belong
 * to the card invoice, not an immediate account debit.
 *
 * This function is pure: it does not persist anything or change a balance.
 */
export function buildExpenseAccountMovements(
  totalCents: number,
  parts: readonly PaymentPart[],
  status: ExpenseLedgerStatus,
): ExpenseAccountMovement[] {
  if (status !== "posted" && status !== "pending") {
    throw new Error("invalid_movement_status");
  }

  validatePaymentSplit(totalCents, [...parts]);

  return parts
    .filter((part) => part.method === "account")
    .map((part) => ({
      accountId: part.targetId,
      kind: "expense",
      amountCents: part.cents,
      status,
    }));
}
