export interface TransferAccount {
  id: string;
  active: boolean;
  balanceCents: number;
}

export type TransferError =
  | "invalid_account"
  | "same_account"
  | "inactive_account"
  | "invalid_amount"
  | "invalid_balance"
  | "insufficient_funds";

export type TransferResult =
  | {
      valid: true;
      amountCents: number;
      sourceBalanceAfterCents: number;
      destinationBalanceAfterCents: number;
    }
  | { valid: false; error: TransferError };

/** Validates an account-to-account transfer without classifying it as income or expense. */
export function validateTransfer(
  accounts: readonly TransferAccount[],
  sourceAccountId: string,
  destinationAccountId: string,
  amountCents: number,
): TransferResult {
  if (
    typeof sourceAccountId !== "string" ||
    !sourceAccountId.trim() ||
    typeof destinationAccountId !== "string" ||
    !destinationAccountId.trim()
  ) {
    return { valid: false, error: "invalid_account" };
  }
  if (sourceAccountId === destinationAccountId) {
    return { valid: false, error: "same_account" };
  }
  if (!Number.isSafeInteger(amountCents) || amountCents <= 0) {
    return { valid: false, error: "invalid_amount" };
  }

  const accountsById = new Map<string, TransferAccount>();
  for (const account of accounts) {
    if (!account.id.trim() || accountsById.has(account.id)) {
      return { valid: false, error: "invalid_account" };
    }
    if (!Number.isSafeInteger(account.balanceCents) || account.balanceCents < 0) {
      return { valid: false, error: "invalid_balance" };
    }
    accountsById.set(account.id, account);
  }

  const source = accountsById.get(sourceAccountId);
  const destination = accountsById.get(destinationAccountId);
  if (!source || !destination) {
    return { valid: false, error: "invalid_account" };
  }
  if (!source.active || !destination.active) {
    return { valid: false, error: "inactive_account" };
  }
  if (source.balanceCents < amountCents) {
    return { valid: false, error: "insufficient_funds" };
  }
  if (!Number.isSafeInteger(destination.balanceCents + amountCents)) {
    return { valid: false, error: "invalid_amount" };
  }

  return {
    valid: true,
    amountCents,
    sourceBalanceAfterCents: source.balanceCents - amountCents,
    destinationBalanceAfterCents: destination.balanceCents + amountCents,
  };
}
