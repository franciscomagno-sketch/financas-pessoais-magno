import { describe, expect, it } from "vitest";
import { buildInstallmentSchedule } from "./installment-rules";

describe("buildInstallmentSchedule", () => {
  const validInput = {
    totalCardAmountCents: 10_000,
    installmentCount: 3,
    firstInvoiceMonth: "2026-01",
    description: "Compra",
  };

  it("distributes remainder cents to the earliest installments", () => {
    const result = buildInstallmentSchedule({
      ...validInput,
      totalCardAmountCents: 1_000,
    });

    expect(result.valid).toBe(true);
    if (!result.valid) return;
    expect(result.installments.map((item) => item.amountCents)).toEqual([334, 333, 333]);
    expect(result.installments.reduce((sum, item) => sum + item.amountCents, 0)).toBe(1_000);
  });

  it("creates monthly invoices and labels each installment", () => {
    const result = buildInstallmentSchedule(validInput);

    expect(result.valid).toBe(true);
    if (!result.valid) return;
    expect(result.installments.map((item) => item.invoiceMonth)).toEqual([
      "2026-01",
      "2026-02",
      "2026-03",
    ]);
    expect(result.installments.map((item) => item.description)).toEqual([
      "Compra (1/3)",
      "Compra (2/3)",
      "Compra (3/3)",
    ]);
    expect(result.installments.map((item) => item.installmentNumber)).toEqual([1, 2, 3]);
    expect(result.installments.every((item) => item.installmentCount === 3)).toBe(true);
  });

  it("rolls invoice months into the next year", () => {
    const result = buildInstallmentSchedule({
      ...validInput,
      installmentCount: 3,
      firstInvoiceMonth: "2026-11",
    });

    expect(result.valid).toBe(true);
    if (!result.valid) return;
    expect(result.installments.map((item) => item.invoiceMonth)).toEqual([
      "2026-11",
      "2026-12",
      "2027-01",
    ]);
  });

  it("rejects zero, negative, or unsafe total amounts", () => {
    for (const totalCardAmountCents of [0, -1, Number.MAX_SAFE_INTEGER + 1]) {
      const result = buildInstallmentSchedule({ ...validInput, totalCardAmountCents });
      expect(result).toEqual({ valid: false, error: "invalid_total" });
    }
  });

  it("rejects installment counts outside the supported range", () => {
    for (const installmentCount of [1, 121, 3.5, 10_001]) {
      const result = buildInstallmentSchedule({ ...validInput, installmentCount });
      expect(result).toEqual({ valid: false, error: "invalid_installment_count" });
    }
  });

  it("rejects malformed or out-of-range invoice months", () => {
    for (const firstInvoiceMonth of ["2026-1", "2026-13", "0000-01"]) {
      const result = buildInstallmentSchedule({ ...validInput, firstInvoiceMonth });
      expect(result).toEqual({ valid: false, error: "invalid_invoice_month" });
    }
  });

  it("rejects an empty description", () => {
    const result = buildInstallmentSchedule({ ...validInput, description: "   " });
    expect(result).toEqual({ valid: false, error: "invalid_description" });
  });
});
