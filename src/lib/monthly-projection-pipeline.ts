import type {
  ProjectableCardInstallment,
  ProjectionEventBuilderError,
  ProjectionEventBuilderInput,
} from "./projection-event-builder";
import { buildProjectionEvents } from "./projection-event-builder";
import type { ProjectionAccount, ProjectionEvent } from "./projection-rules";
import { projectMonthlyBalances } from "./projection-rules";
import type { PendingRecurringDebit } from "./recurring-expense-rules";

export interface MonthlyProjectionPipelineInput {
  accounts: readonly ProjectionAccount[];
  futureEvents: ProjectionEventBuilderInput["futureEvents"];
  recurringDebits: readonly PendingRecurringDebit[];
  cardInstallments: readonly ProjectableCardInstallment[];
  startMonth: string;
  monthCount: number;
}

export interface ProjectedMonth {
  month: string;
  balances: { accountId: string; balanceCents: number }[];
  incomeCents: number;
  accountExpenseCents: number;
  cardInstallmentCents: number;
  totalExpenseCents: number;
  invoicePaymentCents: number;
}

export type MonthlyProjectionPipelineError =
  | ProjectionEventBuilderError
  | "invalid_input"
  | "invalid_account"
  | "invalid_event"
  | "invalid_transfer"
  | "invalid_amount"
  | "insufficient_funds";

export type MonthlyProjectionPipelineResult =
  | { valid: true; events: ProjectionEvent[]; months: ProjectedMonth[] }
  | { valid: false; error: MonthlyProjectionPipelineError };

/** Builds the three event sources and projects balances without persisting or mutating input data. */
export function projectMonthlyEvents(
  input: MonthlyProjectionPipelineInput,
): MonthlyProjectionPipelineResult {
  const built = buildProjectionEvents({
    futureEvents: input.futureEvents,
    recurringDebits: input.recurringDebits,
    cardInstallments: input.cardInstallments,
  });
  if (!built.valid) return built;

  const projected = projectMonthlyBalances(
    [...input.accounts],
    built.events,
    input.startMonth,
    input.monthCount,
  );
  if (!projected.valid) {
    return {
      valid: false,
      error: projected.error as Exclude<
        MonthlyProjectionPipelineError,
        ProjectionEventBuilderError
      >,
    };
  }

  return {
    valid: true,
    events: built.events,
    months: projected.months as ProjectedMonth[],
  };
}
