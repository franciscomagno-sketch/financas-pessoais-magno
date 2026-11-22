import { describe, expect, it } from "vitest";
import {
  buildProjectionEvents,
  type ProjectableCardInstallment,
  type ProjectionEventBuilderInput,
} from "./projection-event-builder";
import type { ProjectionEvent } from "./projection-rules";
import type { PendingRecurringDebit } from "./recurring-expense-rules";

const event = (id: string, date: string): ProjectionEvent => ({
  id,
  date,
  amountCents: 100,
  type: "income",
  accountId: "checking",
});

const recurringDebit = (
  overrides: Partial<PendingRecurringDebit> = {},
): PendingRecurringDebit => ({
  id: "rent-1",
  accountId: "checking",
  dueDate: "2026-01-10",
  amountCents: 250,
  ...overrides,
});

const installment = (
  overrides: Partial<ProjectableCardInstallment> = {},
): ProjectableCardInstallment => ({
  purchaseId: "purchase-1",
  installmentNumber: 1,
  installmentCount: 3,
  invoiceMonth: "2026-01",
  amountCents: 333,
  description: "Purchase (1/3)",
  cardId: "visa",
  ...overrides,
});

const input = (
  overrides: Partial<ProjectionEventBuilderInput> = {},
): ProjectionEventBuilderInput => ({
  futureEvents: [],
  recurringDebits: [],
  cardInstallments: [],
  ...overrides,
});

describe("buildProjectionEvents", () => {
  it("combines event sources and sorts by date, then by id", () => {
    const result = buildProjectionEvents(
      input({
        futureEvents: [event("z-future", "2026-01-20"), event("a-future", "2026-01-20")],
        recurringDebits: [recurringDebit()],
        cardInstallments: [installment()],
      }),
    );

    expect(result).toEqual({
      valid: true,
      events: [
        {
          id: "card-installment:purchase-1:1",
          date: "2026-01-01",
          amountCents: 333,
          type: "card_installment",
          cardId: "visa",
        },
        {
          id: "rent-1",
          date: "2026-01-10",
          amountCents: 250,
          type: "expense",
          accountId: "checking",
        },
        event("a-future", "2026-01-20"),
        event("z-future", "2026-01-20"),
      ],
    });
  });

  it("returns an empty event list for empty inputs", () => {
    expect(buildProjectionEvents(input())).toEqual({ valid: true, events: [] });
  });

  it("rejects duplicate ids across different event sources", () => {
    expect(
      buildProjectionEvents(
        input({
          futureEvents: [event("same-id", "2026-01-01")],
          recurringDebits: [recurringDebit({ id: "same-id" })],
        }),
      ),
    ).toEqual({ valid: false, error: "duplicate_event_id" });
  });

  it("rejects malformed future event ids", () => {
    expect(buildProjectionEvents(input({ futureEvents: [event("  ", "2026-01-01")] }))).toEqual({
      valid: false,
      error: "invalid_input",
    });
  });

  it("rejects invalid recurring debits", () => {
    expect(
      buildProjectionEvents(input({ recurringDebits: [recurringDebit({ dueDate: "2026-02-30" })] })),
    ).toEqual({ valid: false, error: "invalid_recurring_debit" });
  });

  it("rejects invalid card installments", () => {
    expect(
      buildProjectionEvents(input({ cardInstallments: [installment({ installmentNumber: 0 })] })),
    ).toEqual({ valid: false, error: "invalid_card_installment" });
  });

  it("does not reorder or mutate the input arrays", () => {
    const futureEvents = [event("later", "2026-01-20"), event("earlier", "2026-01-01")];
    const recurringDebits = [recurringDebit()];
    const cardInstallments = [installment()];
    const original = [futureEvents.slice(), recurringDebits.slice(), cardInstallments.slice()];

    buildProjectionEvents({ futureEvents, recurringDebits, cardInstallments });

    expect(futureEvents).toEqual(original[0]);
    expect(recurringDebits).toEqual(original[1]);
    expect(cardInstallments).toEqual(original[2]);
  });
});
