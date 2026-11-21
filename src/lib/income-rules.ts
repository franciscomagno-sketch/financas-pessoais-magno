export interface IncomeAccount {
  id: string;
  active: boolean;
  balanceCents: number;
}

export type IncomeError =
  | "invalid_account"
  | "inactive_account"
  | "invalid_amount"
  | "invalid_balance";

export type IncomeResult =
  | {
      valid: true;
      incomeCents: number;
      balanceAfterCents: number;
    }
  | { valid: false; error: IncomeError };

/** Validates a manual income and returns the account balance after crediting it. */
export function validateIncome(
  accounts: readonly IncomeAccount[],
  accountId: string,
  amountCents: number,
): IncomeResult {
  if (
    !Array.isArray(accounts) ||
    typeof accountId !== "string" ||
    !accountId.trim()
  ) {
    return { valid: false, error: "invalid_account" };
  }

  const accountsById = new Map<string, IncomeAccount>();
  for (const account of accounts) {
    if (
      !account ||
      typeof account.id !== "string" ||
      !account.id.trim() ||
      typeof account.active !== "boolean" ||
      accountsById.has(account.id)
    ) {
      return { valid: false, error: "invalid_account" };
    }
    if (
      !Number.isSafeInteger(account.balanceCents) ||
      account.balanceCents < 0
    ) {
      return { valid: false, error: "invalid_balance" };
    }
    accountsById.set(account.id, account);
  }

  const account = accountsById.get(accountId);
  if (!account) return { valid: false, error: "invalid_account" };
  if (!account.active) return { valid: false, error: "inactive_account" };
  if (!Number.isSafeInteger(amountCents) || amountCents <= 0) {
    return { valid: false, error: "invalid_amount" };
  }

  const balanceAfterCents = account.balanceCents + amountCents;
  if (!Number.isSafeInteger(balanceAfterCents)) {
    return { valid: false, error: "invalid_amount" };
  }

  return { valid: true, incomeCents: amountCents, balanceAfterCents };
}
