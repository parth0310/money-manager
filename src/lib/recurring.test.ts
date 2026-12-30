import { expect, test } from 'vitest';
import { limitFor, budgetOverview, putBudget, type Budget } from './budgets';
import type { Category } from './categories';
import type { Entry } from './entries';
import { occurrenceFrom, ruleStatus, setPaused, type Rule } from './recurring';
import { monthTotals } from './stats';

test.each([
  ['2026-01-31', 'monthly', '2026-02-01', '2026-02-28'],
  ['2026-01-31', 'monthly', '2026-03-01', '2026-03-31'],
  ['2028-01-30', 'monthly', '2028-01-31', '2028-02-29'],
  ['2026-12-15', 'monthly', '2026-12-16', '2027-01-15'],
  ['2026-12-15', 'monthly', '2027-01-15', '2027-01-15'],
  ['2028-02-29', 'yearly', '2028-03-01', '2029-02-28'],
  ['2028-02-29', 'yearly', '2031-03-02', '2032-02-29'],
  ['2026-12-28', 'weekly', '2026-12-29', '2027-01-04'],
  ['2026-12-28', 'weekly', '2027-01-06', '2027-01-11'],
  ['2026-05-10', 'monthly', '2026-01-01', '2026-05-10'],
] as const)('%s, %s, from %s on: %s', (start, frequency, day, expected) => {
  expect(occurrenceFrom(start, frequency, day)).toBe(expected);
});

const rule: Rule = {
  id: 'rent',
  type: 'expense',
  amountCents: 100,
  title: '',
  note: '',
  accountId: 'bank',
  categoryId: 'rent',
  frequency: 'monthly',
  startDate: '2026-01-31',
  nextDate: '2026-02-28',
  endDate: null,
  paused: true,
};

test('days during a pause are skipped', () => {
  expect(setPaused(rule, false, '2026-04-15')).toMatchObject({
    paused: false,
    startDate: '2026-01-31',
    nextDate: '2026-04-30',
  });
});

test('a rule ends after its last date', () => {
  expect(ruleStatus({ ...rule, endDate: '2026-02-28' })).toBe('paused');
  expect(ruleStatus({ ...rule, endDate: '2026-02-27' })).toBe('ended');
});

const january = { categoryId: 'rent', month: '2026-01-01', limitCents: 100 };
const march = { categoryId: 'rent', month: '2026-03-01', limitCents: 200 };

test('a limit stays until it is changed, and the past keeps its own', () => {
  const budgets: Budget[] = [march, january];
  const limit = (month: number, year = 2026) =>
    limitFor(budgets, 'rent', { year, month });
  expect([limit(12, 2025), limit(1), limit(2), limit(3), limit(12)]).toEqual([
    null,
    100,
    100,
    200,
    200,
  ]);
  const removed = putBudget(budgets, { ...march, limitCents: null });
  expect(removed).toHaveLength(2);
  expect(limitFor(removed, 'rent', { year: 2026, month: 4 })).toBeNull();
  expect(limitFor(removed, 'rent', { year: 2026, month: 2 })).toBe(100);
});

const category = (id: string, more: Partial<Category> = {}): Category => ({
  id,
  name: id,
  kind: 'expense',
  icon: 'other',
  color: 'teal',
  sortOrder: 1,
  archived: false,
  ...more,
});
const entry = (more: object) =>
  ({ ...rule, id: 'x', date: '2026-01-05', ...more }) as Entry;

test('the budget counts only expenses of categories with a limit', () => {
  const overview = budgetOverview(
    [january],
    [
      category('rent'),
      category('gym'),
      category('old', { archived: true }),
      category('salary', { kind: 'income' }),
    ],
    [
      entry({ amountCents: 80 }),
      entry({ amountCents: 50 }),
      entry({ amountCents: 999, categoryId: 'gym' }),
      entry({ amountCents: 999, type: 'transfer', toAccountId: 'cash' }),
    ],
    { year: 2026, month: 1 },
  );
  expect(overview).toMatchObject({
    limitCents: 100,
    usedCents: 130,
    leftCents: -30,
  });
  expect(overview.withoutLimit.map(({ id }) => id)).toEqual(['gym']);
});

test('every month starts at 0, and the year is the sum of its months', () => {
  const entries = [
    entry({ type: 'income', amountCents: 300, date: '2026-01-31' }),
    entry({ amountCents: 100, date: '2026-01-31' }),
    entry({ amountCents: 50, date: '2026-02-01' }),
    entry({ amountCents: 7, date: '2025-12-31' }),
  ];
  const months = monthTotals(2026, entries, 1);
  expect(
    months.map(({ month, totals }) => [month.month, totals.total]),
  ).toEqual([
    [2, -50],
    [1, 200],
  ]);
});
