import type { CardInvoiceInstallment } from "./installment-expense-rules";
import type { PendingRecurringDebit } from "./recurring-expense-rules";
import type { ProjectionEvent } from "./projection-rules";

export type ProjectableCardInstallment = CardInvoiceInstallment & {
  purchaseId: string;
};

export interface ProjectionEventBuilderInput {
  /** Already prepared one-off events that should enter the projection. */
  futureEvents: readonly ProjectionEvent[];
  /** Recurring occurrences with their actual due dates, not recurrence rules. */
  recurringDebits: readonly PendingRecurringDebit[];
  /** Card installments produced by the installment expense rules. */
  cardInstallments: readonly ProjectableCardInstallment[];
}

export type ProjectionEventBuilderError =
  | "invalid_input"
  | "invalid_recurring_debit"
  | "invalid_card_installment"
  | "duplicate_event_id";

export type ProjectionEventBuilderResult =
  | { valid: true; events: ProjectionEvent[] }
  | { valid: false; error: ProjectionEventBuilderError };

function isDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000")) {
    return false;
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isMonth(value: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value) && !value.startsWith("0000");
}

function isPositiveCents(value: number): boolean {
  return Number.isSafeInteger(value) && value > 0;
}

/**
 * Combines already-dated one-off events, recurring occurrences, and card
 * installments into a deterministic projection list. This function only
 * prepares data: it does not create recurrence dates, persist records, or
 * change balances. Duplicate IDs are rejected instead of double-counted.
 */
export function buildProjectionEvents(
  input: ProjectionEventBuilderInput,
): ProjectionEventBuilderResult {
  if (
    !input ||
    !Array.isArray(input.futureEvents) ||
    !Array.isArray(input.recurringDebits) ||
    !Array.isArray(input.cardInstallments)
  ) {
    return { valid: false, error: "invalid_input" };
  }

  const events: ProjectionEvent[] = [];
  const ids = new Set<string>();
  const add = (event: ProjectionEvent): boolean => {
    if (ids.has(event.id)) return false;
    ids.add(event.id);
    events.push(event);
    return true;
  };

  for (const event of input.futureEvents) {
    if (!event || typeof event.id !== "string" || !event.id.trim()) {
      return { valid: false, error: "invalid_input" };
    }
    if (!add({ ...event })) return { valid: false, error: "duplicate_event_id" };
  }

  for (const debit of input.recurringDebits) {
    if (
      !debit ||
      typeof debit.id !== "string" ||
      !debit.id.trim() ||
      typeof debit.accountId !== "string" ||
      !debit.accountId.trim() ||
      !isDate(debit.dueDate) ||
      !isPositiveCents(debit.amountCents)
    ) {
      return { valid: false, error: "invalid_recurring_debit" };
    }
    if (
      !add({
        id: debit.id,
        date: debit.dueDate,
        amountCents: debit.amountCents,
        type: "expense",
        accountId: debit.accountId,
      })
    ) {
      return { valid: false, error: "duplicate_event_id" };
    }
  }

  for (const installment of input.cardInstallments) {
    if (
      !installment ||
      typeof installment.purchaseId !== "string" ||
      !installment.purchaseId.trim() ||
      typeof installment.cardId !== "string" ||
      !installment.cardId.trim() ||
      !Number.isSafeInteger(installment.installmentNumber) ||
      installment.installmentNumber < 1 ||
      !isMonth(installment.invoiceMonth) ||
      !isPositiveCents(installment.amountCents)
    ) {
      return { valid: false, error: "invalid_card_installment" };
    }
    const id = `card-installment:${installment.purchaseId}:${installment.installmentNumber}`;
    if (
      !add({
        id,
        date: `${installment.invoiceMonth}-01`,
        amountCents: installment.amountCents,
        type: "card_installment",
        cardId: installment.cardId,
      })
    ) {
      return { valid: false, error: "duplicate_event_id" };
    }
  }

  events.sort((left, right) => {
    if (left.date !== right.date) return left.date < right.date ? -1 : 1;
    return left.id < right.id ? -1 : left.id > right.id ? 1 : 0;
  });

  return { valid: true, events };
}
