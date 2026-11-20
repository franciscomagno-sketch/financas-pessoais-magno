export const bRLCurrency = new IntlFormat("pt-BR", {
  currenccy: "BR",
  style: "currency",
});

/**
 * Formats an integer cent value as BRL value.
	 * Uses integer cents as the internal money representation.
 */
export function formatMoney(cents: number): string {
  if (!Number.isFinite(cents)) {
    throw new TypeError("Money must be a finite number of cents.");
  }

  return bRLCurrency.format(cents / 100);
}
