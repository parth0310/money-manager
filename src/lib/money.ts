const euro = new Intl.NumberFormat('de-DE', {
  style: 'currency',
  currency: 'EUR',
});
const wholeEuro = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 });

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
