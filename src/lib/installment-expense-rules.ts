import { validateExpense, type ExpenseCard, type ExpensePart, type ExpenseResult } from "./expense-rules";
import { buildInstallmentSchedule, type InstallmentEntry } from "./installment-rules";
import type { AccountForDebit } from "./account-rules";

export type InstallmentedExpensePart =
  | Extract<ExpensePart, { method: "account" }>
  | (Extract<ExpensePart, { method: "card" }> & {
      installmentCount: number;
      firstInvoiceMonth: string;
    });

export interface InstallmentedExpenseInput {
  accounts: readonly AccountForDebit[];
  cards: readonly ExpenseCard[];
  totalCents: number;
  purchaseMonth: string;
  description: string;
  parts: readonly InstallmentedExpensePart[];
}

export interface CardInvoiceInstallment extends InstallmentEntry {
  cardId: string;
}

export interface MonthlyExpenseProjection {
  month: string;
  amountCents: number;
}

export type InstallmentedExpenseError =
  | "invalid_purchase_month"
  | "invalid_description"
  | "invalid_installment_count"
  | "invalid_invoice_month"
  | Exclude<Extract<ExpenseResult, { valid: false }>["error"], never>;

export type InstallmentedExpenseResult =
  | {
      valid: true;
      expense: Extract<ExpenseResult, { valid: true }>;
      totalCommittedCents: number;
      cardInvoiceInstallments: CardInvoiceInstallment[];
      monthlyExpenseProjection: MonthlyExpenseProjection[];
    }
  | { valid: false; error: InstallmentedExpenseError };

function isMonth(value: string): boolean {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) return false;
  return Number(value.slice(0, 4)) >= 1;
}

/** Validates the full purchase once, while projecting only each card installment into its invoice month. */
export function validateInstallmentedExpense(
  input: InstallmentedExpenseInput,
): InstallmentedExpenseResult {
  if (!isMonth(input.purchaseMonth)) {
    return { valid: false, error: "invalid_purchase_month" };
  }
  if (typeof input.description !== "string" || !input.description.trim()) {
    return { valid: false, error: "invalid_description" };
  }

  const expense = validateExpense(input.accounts, input.cards, input.totalCents, input.parts);
  if (!expense.valid) return expense;

  const cardInvoiceInstallments: CardInvoiceInstallment[] = [];
  const monthlyTotals = new Map<string, number>();
  const accountPaidAtPurchase = [...expense.accountDebits.values()].reduce((sum, cents) => sum + cents, 0);
  if (accountPaidAtPurchase > 0) monthlyTotals.set(input.purchaseMonth, accountPaidAtPurchase);

  for (const part of input.parts) {
    if (part.method !== "card") continue;
    if (!Number.isSafeInteger(part.installmentCount) || part.installmentCount < 1 || part.installmentCount > 120) {
      return { valid: false, error: "invalid_installment_count" };
    }
    if (!isMonth(part.firstInvoiceMonth)) {
      return { valid: false, error: "invalid_invoice_month" };
    }

    const schedule = buildInstallmentSchedule({
      totalCardAmountCents: part.amountCents,
      installmentCount: part.installmentCount,
      firstInvoiceMonth: part.firstInvoiceMonth,
      description: input.description,
    });
    if (!schedule.valid) {
      return {
        valid: false,
        error: schedule.error === "invalid_invoice_month" ? "invalid_invoice_month" : "invalid_installment_count",
      };
    }

    for (const installment of schedule.installments) {
      cardInvoiceInstallments.push({ ...installment, cardId: part.cardId });
      monthlyTotals.set(installment.invoiceMonth, (monthlyTotals.get(installment.invoiceMonth) ?? 0) + installment.amountCents);
    }
  }

  const monthlyExpenseProjection = [...monthlyTotals.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([month, amountCents]) => ({ month, amountCents }));

  return {
    valid: true,
    expense,
    totalCommittedCents: expense.totalCents,
    cardInvoiceInstallments,
    monthlyExpenseProjection,
  };
}
