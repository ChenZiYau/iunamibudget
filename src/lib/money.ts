/** Money is stored as integer cents everywhere; convert only at the edges. */

const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: '$',
  GBP: '£',
  EUR: '€',
  JPY: '¥',
  CNY: '¥',
  INR: '₹',
  AUD: 'A$',
  CAD: 'C$',
};

export function currencySymbol(currency = 'USD'): string {
  return CURRENCY_SYMBOLS[currency] ?? '$';
}

/** Parse a user-typed amount ("4.50", "1,200", "80") into integer cents. */
export function toCents(input: string | number): number {
  if (typeof input === 'number') return Math.round(input * 100);
  const cleaned = input.replace(/[^0-9.]/g, '');
  if (!cleaned) return 0;
  const value = Number.parseFloat(cleaned);
  return Number.isFinite(value) ? Math.round(value * 100) : 0;
}

/** Format integer cents for display, e.g. 450 -> "$4.50". */
export function formatMoney(
  cents: number,
  currency = 'USD',
  opts: { signed?: boolean; symbol?: boolean } = {},
): string {
  const { signed = false, symbol = true } = opts;
  const abs = Math.abs(cents);
  const body = (abs / 100).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const sym = symbol ? currencySymbol(currency) : '';
  const sign = signed ? (cents < 0 ? '−' : '+') : cents < 0 ? '−' : '';
  return `${sign}${sym}${body}`;
}

/** Cents -> editable input string ("4.50"), no symbol. */
export function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2);
}
