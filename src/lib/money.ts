const euro = new Intl.NumberFormat('de-DE', {
  style: 'currency',
  currency: 'EUR',
});
const wholeEuro = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 });

/** Ten million euros is far beyond any real entry and safe for integers. */
const MAX_CENTS = 1_000_000_000;

function signOf(cents: number): string {
  if (cents > 0) return '+';
  return cents < 0 ? '−' : '';
}

/** 123456 → "1.234,56 €". Cents become euros only here, for display. */
export function formatEuro(cents: number): string {
  return (cents < 0 ? '−' : '') + euro.format(Math.abs(cents) / 100);
}

/** Like formatEuro, but always shows + or −. */
export function formatSignedEuro(cents: number): string {
  return signOf(cents) + euro.format(Math.abs(cents) / 100);
}

/** Rounded to whole euros without the symbol, for narrow calendar cells. */
export function formatCompactEuro(cents: number): string {
  return signOf(cents) + wholeEuro.format(Math.abs(cents) / 100);
}

/**
 * Reads a typed amount as cents, or returns null if it is not clear.
 * Accepts "12", "12,5", "12.50", "1.234,56" and "1.234" (thousands).
 */
export function parseEuro(input: string): number | null {
  const text = input.replace(/[\s€]/g, '');
  const thousands = String.raw`[1-9]\d{0,2}(?:\.\d{3})+`;
  const match =
    new RegExp(`^(${thousands})(?:,(\\d{0,2}))?$`).exec(text) ??
    /^(\d+)(?:[.,](\d{0,2}))?$/.exec(text) ??
    /^()[.,](\d{1,2})$/.exec(text);
  if (!match) return null;

  const euros = Number((match[1] ?? '').replaceAll('.', ''));
  const cents = Number((match[2] ?? '').padEnd(2, '0'));
  const total = euros * 100 + cents;
  return total <= MAX_CENTS ? total : null;
}

/** 123456 → "1234,56", ready to edit in a text field. */
export const toAmountInput = (cents: number) =>
  `${Math.floor(cents / 100)},${String(cents % 100).padStart(2, '0')}`;
