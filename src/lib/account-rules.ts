export interface AccountForDebit {
  id: string;
  active: boolean;
  balanceCents: number;
}

export interface AccountDebitPart {
  accountId: string;
  amountCents: number;
}

export type AccountDebitError =
  | "invalid_parts_count"
  | "invalid_amount"
  | "invalid_account"
  | "inactive_account"
  | "invalid_balance"
  | "insufficient_funds";

export type AccountDebitResult =
  | {
      valid: true;
      debitsByAccount: Map<string, number>;
      balancesAfter: Map<string, number>;
    }
  | { valid: false; error: AccountDebitError };

/** Validates up to five account-funded parts without allowing a negative balance. */
export function validateAccountDebits(
  accounts: readonly AccountForDebit[],
  parts: readonly AccountDebitPart[],
): AccountDebitResult {
  if (!Array.isArray(parts) || parts.length < 1 || parts.length > 5) {
    return { valid: false, error: "invalid_parts_count" };
  }

  const accountsById = new Map<string, AccountForDebit>();
  for (const account of accounts) {
    if (!account.id.trim() || accountsById.has(account.id)) {
      return { valid: false, error: "invalid_account" };
    }
    if (!Number.isSafeInteger(account.balanceCents) || account.balanceCents < 0) {
      return { valid: false, error: "invalid_balance" };
    }
    accountsById.set(account.id, account);
  }

  const debitsByAccount = new Map<string, number>();
  for (const part of parts) {
    if (!Number.isSafeInteger(part.amountCents) || part.amountCents <= 0) {
      return { valid: false, error: "invalid_amount" };
    }
    const account = accountsById.get(part.accountId);
    if (!account) return { valid: false, error: "invalid_account" };
    if (!account.active) return { valid: false, error: "inactive_account" };

    const debit = (debitsByAccount.get(part.accountId) ?? 0) + part.amountCents;
    if (!Number.isSafeInteger(debit)) return { valid: false, error: "invalid_amount" };
    debitsByAccount.set(part.accountId, debit);
  }

  const balancesAfter = new Map<string, number>();
  for (const [accountId, debit] of debitsByAccount) {
    const balance = accountsById.get(accountId)!.balanceCents;
    if (debit > balance) return { valid: false, error: "insufficient_funds" };
    balancesAfter.set(accountId, balance - debit);
  }

  return { valid: true, debitsByAccount, balancesAfter };
}
