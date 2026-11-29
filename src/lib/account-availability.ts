import type { AccountMovementDraft } from "./account-movement-builder";

export interface AccountAvailabilityRecord {
  id: string;
  userId: string;
  isActive: boolean;
  balanceCents: number;
}

export interface AccountAvailabilityInput {
  userId: string;
  accounts: readonly AccountAvailabilityRecord[];
  movements: readonly AccountMovementDraft[];
}

export interface AccountAvailabilityResult {
  movements: readonly AccountMovementDraft[];
  resultingBalanceCentsByAccountId: Readonly<Record<string, number>>;
}

function requireText(value: string, errorCode: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(errorCode);
  }
  return value;
}

function requireSafeCents(value: number, errorCode: string): number {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error(errorCode);
  }
  return value;
}

/**
 * Validates that every movement targets an active account owned by the user
 * and that applying all movements leaves each account at or above zero.
 * This function is pure: it does not write records or update balances.
 */
export function validateAccountAvailability(
  input: AccountAvailabilityInput,
): AccountAvailabilityResult {
  const userId = requireText(input.userId, "user_id_required");
  const accountsById = new Map<string, AccountAvailabilityRecord>();
  const balances = new Map<string, number>();

  for (const account of input.accounts) {
    const accountId = requireText(account.id, "account_id_required");
    if (accountsById.has(accountId)) {
      throw new Error("duplicate_account_id");
    }
    if (account.userId !== userId) {
      throw new Error("account_not_owned_by_user");
    }
    if (typeof account.isActive !== "boolean") {
      throw new Error("invalid_account_status");
    }
    if (!account.isActive) {
      throw new Error("account_inactive");
    }
    accountsById.set(accountId, account);
    balances.set(
      accountId,
      requireSafeCents(account.balanceCents, "invalid_account_balance"),
    );
  }

  for (const movement of input.movements) {
    if (movement.user_id !== userId) {
      throw new Error("movement_not_owned_by_user");
    }
    const accountId = requireText(movement.account_id, "account_id_required");
    if (!accountsById.has(accountId)) {
      throw new Error("account_not_found");
    }
    if (movement.direction !== "credit" && movement.direction !== "debit") {
      throw new Error("invalid_movement_direction");
    }
    const amountCents = requireSafeCents(
      movement.amount_cents,
      "invalid_movement_amount",
    );
    if (amountCents === 0) {
      throw new Error("invalid_movement_amount");
    }

    const current = balances.get(accountId)!;
    const next = current + (movement.direction === "credit" ? amountCents : -amountCents);
    if (!Number.isSafeInteger(next)) {
      throw new Error("account_balance_overflow");
    }
    if (next < 0) {
      throw new Error("insufficient_account_balance");
    }
    balances.set(accountId, next);
  }

  return {
    movements: input.movements,
    resultingBalanceCentsByAccountId: Object.fromEntries(balances),
  };
}
