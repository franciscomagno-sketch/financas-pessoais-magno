import {
  validateAccountAvailability,
  type AccountAvailabilityRecord,
  type AccountAvailabilityResult,
} from "./account-availability";
import {
  buildAccountMovements,
  type AccountMovementInput,
} from "./account-movement-builder";

export interface ValidatedAccountTransactionPlanInput {
  transaction: AccountMovementInput;
  accounts: readonly AccountAvailabilityRecord[];
}

/**
 * Builds account ledger movements and checks ownership, activity, and balances.
 * This is a pure planning function: it does not persist data or change balances.
 */
export function buildValidatedAccountTransactionPlan(
  input: ValidatedAccountTransactionPlanInput,
): AccountAvailabilityResult {
  const movements = buildAccountMovements(input.transaction);

  return validateAccountAvailability({
    userId: input.transaction.userId,
    accounts: input.accounts,
    movements,
  });
}
