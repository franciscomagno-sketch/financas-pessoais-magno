export type PaymentPart =
  | { method: "account"; accountId: string; amountCents: number }
  | { method: "card"; cardId: string; amountCents: number };

export interface AccountBalanceInputs {
  openingBalanceCents: number;
  incomeCents: number;
  accountExpensesCents: number;
  transfersInCents: number;
  transfersOutCents: number;
  cardPaymentsCents: number;
}

export type SplitExpenseResult =
  | { valid: true; expenseCents: number; accountDebits: Map<string, number>; cardCharges: Map<string, number> }
  | { valid: false; error: "invalid_total" | "invalid_parts_count" | "invalid_part_amount" | "invalid_part_target" | "sum_mismatch" };

const validCents = (n: unknown): n is number => typeof n === "number" && Number.isSafeInteger(n) && n >= 0;
const checked = (n: number): number => {
  if (!Number.isSafeInteger(n)) throw new RangeError("Money total exceeds the safe integer range.");
  return n;
};

/** Account formula in integer cents; card purchases are not counted again when the bill is paid. */
export function calculateAccountBalanceCents(i: AccountBalanceInputs): number {
  for (const value of Object.values(i)) {
    if (!validCents(value)) throw new TypeError("Balance inputs must be non-negative safe integer cents.");
  }
  const credits = checked(checked(i.openingBalanceCents + i.incomeCents) + i.transfersInCents);
  return checked(checked(checked(credits - i.accountExpensesCents) - i.transfersOutCents) - i.cardPaymentsCents);
}

/** Validates up to five split payment parts and returns the expense total only once. */
export function validateSplitExpense(totalCents: number, parts: readonly PaymentPart[]): SplitExpenseResult {
  if (!validCents(totalCents) || totalCents === 0) return { valid: false, error: "invalid_total" };
  if (!Array.isArray(parts) || parts.length < 1 || parts.length > 5) return { valid: false, error: "invalid_parts_count" };
  let sum = 0;
  const accountDebits = new Map<string, number>();
  const cardCharges = new Map<string, number>();
  for (const part of parts) {
    if (!validCents(part?.amountCents) || part.amountCents === 0) return { valid: false, error: "invalid_part_amount" };
    sum += part.amountCents;
    if (!Number.isSafeInteger(sum)) return { valid: false, error: "invalid_part_amount" };
    const isAccount = part.method === "account";
    const id = isAccount ? part.accountId : part.method === "card" ? part.cardId : "";
    if (typeof id !== "string" || !id.trim()) return { valid: false, error: "invalid_part_target" };
    const target = isAccount ? accountDebits : cardCharges;
    const next = (target.get(id) ?? 0) + part.amountCents;
    if (!Number.isSafeInteger(next)) return { valid: false, error: "invalid_part_amount" };
    target.set(id, next);
  }
  if (sum !== totalCents) return { valid: false, error: "sum_mismatch" };
  return { valid: true, expenseCents: totalCents, accountDebits, cardCharges };
}
