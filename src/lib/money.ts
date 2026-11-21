export const brlCurrency = new Intl.NumberFormat("pt-BR", {
  currency: "BRL",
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

  return brlCurrency.format(cents / 100);
}
