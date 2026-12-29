/** Class names shared by controls on several screens. */
export const inputClass =
  'block min-h-12 w-full min-w-0 rounded-xl border border-control bg-card px-3 text-ink placeholder:text-ink-muted aria-invalid:border-expense';

const button =
  'inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-5 font-semibold disabled:opacity-60';

export const primaryButton = `${button} bg-brand text-on-brand hover:bg-brand-strong`;
export const secondaryButton = `${button} border border-control bg-card text-ink hover:bg-brand-soft`;
export const dangerButton = `${button} text-expense hover:bg-track`;

export const cardClass =
  'divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card';

/** Leaves room for the arrow of a dropdown. */
export const selectClass = `${inputClass} pr-9`;
