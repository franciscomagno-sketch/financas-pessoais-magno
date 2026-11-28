import { describe, expect, it } from "vitest";
import {
  validateTransactionDraft,
  type TransactionDraftInput,
} from "./transaction-validation";

const accountPart = {
  method: "account",
  targetId: "checking-1",
  cents: 1_000,
} as const;

const validIncome: TransactionDraftInput = {
  kind: "income",
  amountCents: 5_000,
  date: "2026-11-28",
  description: "Pagamento",
  categoryId: "salary",
};

const validExpense: TransactionDraftInput = {
  kind: "expense",
  amountCents: 1_000,
  date: "2026-11-28",
  description: "Mercado",
  categoryId: "food",
  paymentParts: [accountPart],
};

describe("validateTransactionDraft", () => {
  it("accepts a valid income without payment parts", () => {
    expect(() => validateTransactionDraft(validIncome)).not.toThrow();
  });

  it("accepts an expense with a mixed account and card split totaling the exact amount", () => {
    expect(() =>
      validateTransactionDraft({
        ...validExpense,
        amountCents: 10_000,
        paymentParts: [
          accountPart,
          { method: "card", targetId: "card-1", cents: 9_000 },
        ],
      }),
    ).not.toThrow();
  });

  it.each([0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1])(
    "rejects invalid amount in cents: %s",
    (amountCents) => {
      expect(() =>
        validateTransactionDraft({ ...validIncome, amountCents }),
      ).toThrow("invalid_amount");
    },
  );

  it.each(["2026-02-30", "2026-13-01", "28-11-2026", ""])(
    "rejects invalid calendar date: %s",
    (date) => {
      expect(() => validateTransactionDraft({ ...validIncome, date })).toThrow(
        "invalid_date",
      );
    },
  );

  it.each(["", "   "])("rejects blank description", (description) => {
    expect(() =>
      validateTransactionDraft({ ...validIncome, description }),
    ).toThrow("invalid_description");
  });

  it.each([null, "", "   "])("rejects missing category", (categoryId) => {
    expect(() =>
      validateTransactionDraft({
        ...validIncome,
        categoryId: categoryId as string | null,
      }),
    ).toThrow("invalid_category");
  });

  it("requires payment parts for expenses", () => {
    const { paymentParts: _ignored, ...expenseWithoutParts } = validExpense;
    expect(() => validateTransactionDraft(expenseWithoutParts)).toThrow(
      "payment_parts_required",
    );
  });

  it("does not allow payment parts for income", () => {
    expect(() =>
      validateTransactionDraft({ ...validIncome, paymentParts: [accountPart] }),
    ).toThrow("payment_parts_not_allowed");
  });

  it("rejects a split whose sum differs from the expense amount", () => {
    expect(() =>
      validateTransactionDraft({
        ...validExpense,
        paymentParts: [
          accountPart,
          { method: "card", targetId: "card-1", cents: 999 },
        ],
      }),
    ).toThrow("invalid_payment_split");
  });
});
