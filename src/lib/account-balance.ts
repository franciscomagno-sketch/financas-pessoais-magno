export type AccountMovementKind =
  | "opening_balance"
  | "income"
  | "expense"
  | "transfer_in"
  | "transfer_out"
  | "card_payment"
  | "adjustment";

export type AccountMovementStatus = "posted" | "pending";
export type BalanceDirection = "credit" | "debit";

export interface AccountMovement {
  kind: AccountMovementKind;
  amountCents: number;
  status: AccountMovementStatus;
  /** Required only for opening-balance and adjustment entries. */
  direction?: BalanceDirection;
}

/**
 * Calculates the current account balance from ledger movements, in cents.
 * Pending movements are excluded. Callers must pass only movements belonging
 * to the account and use a separate projection for future/pending activity.
 */
export function calculateAccountBalance(movements: readonly AccountMovement[]): number {
  let balance = 0;

  for (const movement of movements) {
    if (!Number.isSafeInteger(movement.amountCents) || movement.amountCents <= 0) {
      throw new Error("invalid_movement_amount");
    }
    if (movement.status !== "posted" && movement.status !== "pending") {
      throw new Error("invalid_movement_status");
    }

    const directional = movement.kind === "opening_balance" || movement.kind === "adjustment";
    if (directional) {
      if (movement.direction !== "credit" && movement.direction !== "debit") {
        throw new Error("movement_direction_required");
      }
    } else if (movement.direction !== undefined) {
      throw new Error("movement_direction_not_allowed");
    }

    if (movement.status === "pending") continue;

    const isCredit =
      movement.kind === "income" ||
      movement.kind === "transfer_in" ||
      ((movement.kind === "opening_balance" || movement.kind === "adjustment") &&
        movement.direction === "credit");
    const isDebit =
      movement.kind === "expense" ||
      movement.kind === "transfer_out" ||
      movement.kind === "card_payment" ||
      ((movement.kind === "opening_balance" || movement.kind === "adjustment") &&
        movement.direction === "debit");

    if (!isCredit && !isDebit) throw new Error("invalid_movement_kind");
    balance += isCredit ? movement.amountCents : -movement.amountCents;
    if (!Number.isSafeInteger(balance)) throw new Error("balance_overflow");
  }

  return balance;
}
