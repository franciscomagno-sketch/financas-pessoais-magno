import { describe, expect, it } from "vitest";
import { formatMoney } from "./money";

describe("formatMoney", () => {
  it("formats integer cents as Brazilian reais", () => {
    expect(formatMoney(1234).replace(/\s/g, " ")).toBe("R$ 12,34");
  });

  it("formats zero", () => {
    expect(formatMoney(0).replace(/\s/g, " ")).toBe("R$ 0,00");
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
    "rejects non-finite value %s",
    (value) => {
      expect(() => formatMoney(value)).toThrow(TypeError);
    },
  );
});
