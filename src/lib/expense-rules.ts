import { validateAccountDebits, type AccountForDebit, type AccountDebitPart } from "./account-rules";

export interface ExpenseCard {
  id: string;
  active: boolean;
  availableLimitCents: number;
}

export type ExpensePart =
  | { method: "account"; accountId: string; amountCents: number }
  | { method: "card"; cardId: string; amountCents: number };

export type ExpenseError =
  | "invalid_total"
  | "invalid_parts_count"
  | "invalid_amount"
  | "total_mismatch"
  | "invalid_account"
  | "inactive_account"
  | "invalid_balance"
  | "insufficient_funds"
  | "invalid_card"
  | "inactive_card"
  | "invalid_available_limit"
  | "card_limit_exceeded";

export type ExpenseResult =
  | {
      valid: true;
      totalCents: number;
      accountDebits: Map<string, number>;
      accountBalancesAfter: Map<string, number>;
      cardCharges: Map<string, number>;
      cardAvailableAfter: Map<string, number>;
    }
  | { valid: false; error: ExpenseError };

/** Validates split expense parts without recording a transaction. */
export function validateExpense(
  accounts: readonly AccountForDebit[],
  cards: readonly ExpenseCard[],
  totalCents: number,
  parts: readonly ExpensePart[],
): ExpenseResult {
  if (!Number.isSafeInteger(totalCents) || totalCents <= 0) {
    return { valid: false, error: "invalid_total" };
  }
  if (!Array.isArray(parts) || parts.length < 1 || parts.length > 5) {
    return { valid: false, error: "invalid_parts_count" };
  }

  let partsTotal = 0;
  const accountParts: AccountDebitPart[] = [];
  const cardsById = new Map<string, ExpenseCard>();
  for (const card of cards) {
    if (!card || typeof card.id !== "string" || !card.id.trim() || cardsById.has(card.id)) {
      return { valid: false, error: "invalid_card" };
    }
    if (!Number.isSafeInteger(card.availableLimitCents) || card.availableLimitCents < 0) {
      return { valid: false, error: "invalid_available_limit" };
    }
    cardsById.set(card.id, card);
  }

  const cardCharges = new Map<string, number>();
  for (const part of parts) {
    if (!part || !Number.isSafeInteger(part.amountCents) || part.amountCents <= 0) {
      return { valid: false, error: "invalid_amount" };
    }
    partsTotal += part.amountCents;
    if (!Number.isSafeInteger(partsTotal)) {
      return { valid: false, error: "invalid_amount" };
    }

    if (part.method === "account") {
      accountParts.push({ accountId: part.accountId, amountCents: part.amountCents });
    } else if (part.method === "card") {
      const card = cardsById.get(part.cardId);
      if (!card) return { valid: false, error: "invalid_card" };
      if (!card.active) return { valid: false, error: "inactive_card" };
      const charge = (cardCharges.get(card.id) ?? 0) + part.amountCents;
      if (!Number.isSafeInteger(charge)) return { valid: false, error: "invalid_amount" };
      cardCharges.set(card.id, charge);
    } else {
      return { valid: false, error: "invalid_amount" };
    }
  }

  if (partsTotal !== totalCents) return { valid: false, error: "total_mismatch" };

  let accountDebits = new Map<string, number>();
  let accountBalancesAfter = new Map<string, number>();
  if (accountParts.length > 0) {
    const result = validateAccountDebits(accounts, accountParts);
    if (!result.valid) return result;
    accountDebits = result.debitsByAccount;
    accountBalancesAfter = result.balancesAfter;
  }

  const cardAvailableAfter = new Map<string, number>();
  for (const [cardId, charge] of cardCharges) {
    const card = cardsById.get(cardId)!;
    if (charge > card.availableLimitCents) {
      return { valid: false, error: "card_limit_exceeded" };
    }
    cardAvailableAfter.set(cardId, card.availableLimitCents - charge);
  }

  return {
    valid: true,
    totalCents,
    accountDebits,
    accountBalancesAfter,
    cardCharges,
    cardAvailableAfter,
  };
}
