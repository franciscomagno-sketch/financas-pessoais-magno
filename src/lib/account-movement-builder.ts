import { validatePaymentSplit } from "./payment-split";
import type { PaymentPart } from "./payment-split";
import type { BalanceDirection } from "./account-balance";

export type AccountMovementTransactionType =
  | "income"
  | "expense"
  | "transfer"
  | "opening_balance"
  | "adjustment"
  | "card_payment";

export interface AccountMovementDraft {
  user_id: string;
  transaction_id: string;
  movement_number: number;
  account_id: string;
  direction: BalanceDirection;
  amount_cents: number;
}

export interface AccountAllocation {
  accountId: string;
  amountCents: number;
}

type CommonInput = {
  userId: string;
  transactionId: string;
  amountCents: number;
};

export type AccountMovementInput = CommonInput & (
  | { type: "income"; accountId: string }
  | { type: "opening_balance"; accountId: string }
  | { type: "expense"; parts: readonly PaymentPart[] }
  | { type: "transfer"; sourceAccountId: string; destinationAccountId: string }
  | { type: "adjustment"; accountId: string; direction: BalanceDirection }
  | { type: "card_payment"; allocations: readonly AccountAllocation[] }
);

function requireText(value: string, errorCode: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(errorCode);
  }
  return value;
}

function requirePositiveCents(value: number, errorCode = "invalid_movement_amount"): number {
  if (!Number.isSafeInteger(value) || value <= 0) throw new Error(errorCode);
  return value;
}

function makeMovement(
  input: CommonInput,
  movementNumber: number,
  accountId: string,
  direction: BalanceDirection,
  amountCents = input.amountCents,
): AccountMovementDraft {
  return {
    user_id: input.userId,
    transaction_id: input.transactionId,
    movement_number: movementNumber,
    account_id: requireText(accountId, "account_id_required"),
    direction,
    amount_cents: requirePositiveCents(amountCents),
  };
}

function sumAllocations(allocations: readonly AccountAllocation[]): number {
  let total = 0;
  for (const allocation of allocations) {
    requireText(allocation.accountId, "account_id_required");
    requirePositiveCents(allocation.amountCents);
    total += allocation.amountCents;
    if (!Number.isSafeInteger(total)) throw new Error("allocation_total_overflow");
  }
  return total;
}

/**
 * Builds ledger rows for the database. It is pure: it never writes records or
 * changes balances. Transaction status remains on the parent transaction.
 */
export function buildAccountMovements(
  input: AccountMovementInput,
): AccountMovementDraft[] {
  requireText(input.userId, "user_id_required");
  requireText(input.transactionId, "transaction_id_required");
  requirePositiveCents(input.amountCents, "invalid_transaction_amount");

  switch (input.type) {
    case "income":
      return [makeMovement(input, 1, input.accountId, "credit")];

    case "opening_balance":
      return [makeMovement(input, 1, input.accountId, "credit")];

    case "expense": {
      validatePaymentSplit(input.amountCents, [...input.parts]);
      return input.parts.flatMap((part, index) =>
        part.method === "account"
          ? [makeMovement(input, index + 1, part.targetId, "debit", part.cents)]
          : [],
      );
    }

    case "transfer": {
      const source = requireText(input.sourceAccountId, "account_id_required");
      const destination = requireText(input.destinationAccountId, "account_id_required");
      if (source === destination) throw new Error("transfer_accounts_must_differ");
      return [
        makeMovement(input, 1, source, "debit"),
        makeMovement(input, 2, destination, "credit"),
      ];
    }

    case "adjustment":
      if (input.direction !== "credit" && input.direction !== "debit") {
        throw new Error("invalid_movement_direction");
      }
      return [makeMovement(input, 1, input.accountId, input.direction)];

    case "card_payment": {
      if (!Array.isArray(input.allocations) || input.allocations.length === 0) {
        throw new Error("card_payment_allocation_required");
      }
      const allocated = sumAllocations(input.allocations);
      if (allocated !== input.amountCents) {
        throw new Error("card_payment_allocation_total_mismatch");
      }
      return input.allocations.map((allocation, index) =>
        makeMovement(input, index + 1, allocation.accountId, "debit", allocation.amountCents),
      );
    }
  }
}
