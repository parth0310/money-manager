import { z } from 'zod';

/** What one Splitwise expense means for the app. */
export type Change = {
  external_id: number;
  external_updated_at: string;
} & (
  | { kind: 'gone' }
  | {
      kind: 'share';
      date: string;
      title: string;
      amount_cents: number;
      reason: null;
    }
  | {
      kind: 'unsupported';
      date: string;
      title: string;
      amount_cents: number | null;
      reason: 'currency' | 'several_payers';
    }
);

const MAX_CENTS = 1_000_000_000;

/** Turns text such as "25.5" into 2550 without ever using a decimal number. */
const cents = z
  .string()
  .regex(/^\d{1,9}(\.\d{1,2})?$/)
  .transform((text) => {
    const [euros = '', rest = ''] = text.split('.');
    return Number(euros + rest.padEnd(2, '0'));
  });

const time = z.iso.datetime({ offset: true });

const headerSchema = z.object({
  id: z.int().positive(),
  updated_at: time,
  deleted_at: time.nullish(),
  payment: z.boolean().nullish(),
});

const expenseSchema = z.object({
  description: z.string(),
  cost: cents,
  currency_code: z.string(),
  date: time,
  users: z.array(
    z.object({ user_id: z.int(), paid_share: cents, owed_share: cents }),
  ),
});

const berlinDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Berlin',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function toBerlinDate(moment: string): string {
  const parts = berlinDate.formatToParts(new Date(moment));
  const part = (type: string) =>
    parts.find((item) => item.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

/**
 * Only the user's own share counts. Repayments, and expenses the user has no
 * share in, are not imported. Throws if the expense cannot be understood.
 */
export function convertExpense(expense: unknown, userId: number): Change {
  const header = headerSchema.parse(expense);
  const base = {
    external_id: header.id,
    external_updated_at: header.updated_at,
  };
  if (header.deleted_at || header.payment) return { ...base, kind: 'gone' };

  const { users, cost, currency_code, ...rest } = expenseSchema.parse(expense);
  const me = users.find((user) => user.user_id === userId);
  if (!me || me.owed_share === 0) return { ...base, kind: 'gone' };
  if (me.owed_share > MAX_CENTS) throw new Error('The amount is too large');

  const details = {
    ...base,
    date: toBerlinDate(rest.date),
    // Counted like the database does, so an emoji is never cut in half.
    title: Array.from(rest.description.trim()).slice(0, 80).join('').trim(),
  };
  if (currency_code !== 'EUR') {
    return {
      ...details,
      kind: 'unsupported',
      amount_cents: null,
      reason: 'currency',
    };
  }
  if (me.paid_share > 0 && me.paid_share < cost) {
    return {
      ...details,
      kind: 'unsupported',
      amount_cents: me.owed_share,
      reason: 'several_payers',
    };
  }
  return {
    ...details,
    kind: 'share',
    amount_cents: me.owed_share,
    reason: null,
  };
}
