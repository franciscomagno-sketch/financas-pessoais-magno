export interface InstallmentScheduleInput {
  totalCardAmountCents: number;
  installmentCount: number;
  firstInvoiceMonth: string;
  description: string;
}

export interface InstallmentEntry {
  installmentNumber: number;
  installmentCount: number;
  invoiceMonth: string;
  amountCents: number;
  description: string;
}

export type InstallmentScheduleError =
  | "invalid_total"
  | "invalid_installment_count"
  | "invalid_invoice_month"
  | "invalid_description";

export type InstallmentScheduleResult =
  | { valid: true; installments: InstallmentEntry[] }
  | { valid: false; error: InstallmentScheduleError };

const MAX_INSTALLMENTS = 120;

function parseInvoiceMonth(value: string): { year: number; month: number } | null {
  const match = /^(\d{4})-(\d{2})$/.exec(value);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  if (year < 1 || month < 1 || month > 12) return null;

  return { year, month };
}

function addMonths(year: number, month: number, offset: number): string {
  const absoluteMonth = year * 12 + month - 1 + offset;
  const resultYear = Math.floor(absoluteMonth / 12);
  const resultMonth = (absoluteMonth % 12) + 1;
  return `${String(resultYear).padStart(4, "0")}-${String(resultMonth).padStart(2, "0")}`;
}

/** Builds a card installment schedule without recording a purchase or changing a card balance. */
export function buildInstallmentSchedule(
  input: InstallmentScheduleInput,
): InstallmentScheduleResult {
  if (
    !Number.isSafeInteger(input.totalCardAmountCents) ||
    input.totalCardAmountCents <= 0
  ) {
    return { valid: false, error: "invalid_total" };
  }

  if (
    !Number.isSafeInteger(input.installmentCount) ||
    input.installmentCount < 2 ||
    input.installmentCount > MAX_INSTALLMENTS ||
    input.installmentCount > input.totalCardAmountCents
  ) {
    return { valid: false, error: "invalid_installment_count" };
  }

  const firstMonth = parseInvoiceMonth(input.firstInvoiceMonth);
  if (!firstMonth) {
    return { valid: false, error: "invalid_invoice_month" };
  }

  if (typeof input.description !== "string" || !input.description.trim()) {
    return { valid: false, error: "invalid_description" };
  }

  const baseAmount = Math.floor(input.totalCardAmountCents / input.installmentCount);
  const remainder = input.totalCardAmountCents % input.installmentCount;
  const description = input.description.trim();

  const installments: InstallmentEntry[] = Array.from(
    { length: input.installmentCount },
    (_, index) => ({
      installmentNumber: index + 1,
      installmentCount: input.installmentCount,
      invoiceMonth: addMonths(firstMonth.year, firstMonth.month, index),
      amountCents: baseAmount + (index < remainder ? 1 : 0),
      description: `${description} (${index + 1}/${input.installmentCount})`,
    }),
  );

  return { valid: true, installments };
}
