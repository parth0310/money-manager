import { expect, test } from 'vitest';
import {
  addDays,
  addMonths,
  daysInMonth,
  shiftMonths,
  todayInBerlin,
  weekdayIndex,
} from './dates';
import {
  filterEntries,
  groupByDay,
  sumEntries,
  type Entry,
  type EntryFilters,
} from './entries';
import { accountBalance, summarizeBalances, type Account } from './accounts';
import { moveWithinGroup } from './lists';
import {
  categoryShares,
  categoryTrend,
  getRange,
  shiftRange,
  toPercentages,
} from './stats';
import {
  formatCompactEuro,
  formatEuro,
  formatSignedEuro,
  parseEuro,
  toAmountInput,
} from './money';

const entries: Entry[] = [
  {
    id: '1',
    date: '2026-03-01',
    type: 'income',
    amountCents: 10000,
    title: 'A',
    accountId: 'bank',
    note: '',
    categoryId: 'gift',
  },
  {
    id: '2',
    date: '2026-03-02',
    type: 'expense',
    amountCents: 2550,
    title: 'B',
    accountId: 'bank',
    note: '',
    categoryId: 'gym',
  },
  {
    id: '3',
    date: '2026-03-02',
    type: 'transfer',
    amountCents: 9999,
    title: 'C',
    accountId: 'bank',
    note: '',
    toAccountId: 'cash',
  },
];

test('formats cents as German euros', () => {
  expect(formatEuro(123456)).toBe('1.234,56\u00a0€');
  expect(formatEuro(-5)).toBe('−0,05\u00a0€');
  expect(formatSignedEuro(100)).toBe('+1,00\u00a0€');
  expect(formatSignedEuro(0)).toBe('0,00\u00a0€');
  expect(formatCompactEuro(-285000)).toBe('−2.850');
});

test('leaves transfers out of income and expenses', () => {
  expect(sumEntries(entries)).toEqual({
    income: 10000,
    expenses: 2550,
    total: 7450,
  });
});

test('groups entries by day, newest first', () => {
  expect(
    groupByDay(entries).map((day) => [day.date, day.entries.length]),
  ).toEqual([
    ['2026-03-02', 2],
    ['2026-03-01', 1],
  ]);
});

test('uses the date in Berlin, not in UTC', () => {
  expect(todayInBerlin(new Date('2026-12-31T23:30:00Z'))).toBe('2027-01-01');
  expect(todayInBerlin(new Date('2026-07-01T21:59:00Z'))).toBe('2026-07-01');
});

test('handles year ends, leap years and weeks starting on Monday', () => {
  expect(addMonths({ year: 2026, month: 12 }, 1)).toEqual({
    year: 2027,
    month: 1,
  });
  expect(addMonths({ year: 2026, month: 1 }, -1)).toEqual({
    year: 2025,
    month: 12,
  });
  expect(daysInMonth({ year: 2028, month: 2 })).toBe(29);
  expect(weekdayIndex('2026-12-28')).toBe(0);
  expect(weekdayIndex('2026-12-27')).toBe(6);
});

test('steps by day and month without skipping short months', () => {
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  expect(shiftMonths('2026-01-31', 1)).toBe('2026-02-28');
  expect(shiftMonths('2028-02-29', 12)).toBe('2029-02-28');
});

test.each([
  ['12', 1200],
  ['12,5', 1250],
  ['12.50', 1250],
  ['0,07', 7],
  [',5', 50],
  ['1.234,56', 123456],
  ['1.234', 123400],
  ['1.234.567,8', 123456780],
  [' 1.234,56 € ', 123456],
  ['1234,56', 123456],
])('reads "%s" as %i cents', (text, cents) => {
  expect(parseEuro(text)).toBe(cents);
});

test.each([
  '',
  'abc',
  '-5',
  '1,234',
  '1,234.56',
  '12,345',
  '1.23.4',
  '99999999999',
])('rejects "%s" instead of guessing', (text) => {
  expect(parseEuro(text)).toBeNull();
});

test('turns cents back into the same typed amount', () => {
  for (const cents of [5, 50, 1250, 123456]) {
    expect(parseEuro(toAmountInput(cents))).toBe(cents);
  }
});

test('calculates balances with transfers in both directions', () => {
  const bank: Account = {
    id: 'bank',
    name: 'Bank',
    type: 'bank',
    startingBalanceCents: 5000,
    archived: false,
  };
  expect(accountBalance(bank, entries)).toBe(5000 + 10000 - 2550 - 9999);
  expect(accountBalance({ ...bank, id: 'cash' }, entries)).toBe(5000 + 9999);
  expect(summarizeBalances([300, -100, 50])).toEqual({
    assets: 350,
    liabilities: -100,
    total: 250,
  });
});

test('percentages always add up to 100', () => {
  expect(toPercentages([1, 1, 1])).toEqual([34, 33, 33]);
  expect(toPercentages([])).toEqual([]);
  expect(toPercentages([0, 0])).toEqual([0, 0]);
});

test('sums categories without transfers and follows them over six months', () => {
  expect(categoryShares(entries, 'expense')).toEqual([
    { categoryId: 'gym', cents: 2550, percent: 100 },
  ]);
  const trend = categoryTrend(entries, 'gym', { year: 2026, month: 4 });
  expect(trend.map(({ cents }) => cents)).toEqual([0, 0, 0, 0, 2550, 0]);
});

test('finds the dates of a period', () => {
  expect(getRange('week', '2027-01-01')).toEqual({
    from: '2026-12-28',
    to: '2027-01-03',
  });
  expect(getRange('month', '2028-02-10').to).toBe('2028-02-29');
  expect(shiftRange({ from: '2026-03-01', to: '2026-03-10' }, -1)).toEqual({
    from: '2026-02-19',
    to: '2026-02-28',
  });
});

test('combines filters', () => {
  const none: EntryFilters = {
    text: '',
    type: '',
    categoryId: '',
    accountId: '',
    minCents: null,
    maxCents: null,
  };
  const ids = (filters: Partial<EntryFilters>) =>
    filterEntries(entries, { ...none, ...filters }).map(({ id }) => id);
  expect(ids({ accountId: 'cash' })).toEqual(['3']);
  expect(ids({ text: ' b ' })).toEqual(['2']);
  expect(ids({ minCents: 9999, maxCents: 10000 })).toEqual(['1', '3']);
  expect(ids({ type: 'expense', minCents: 9999 })).toEqual([]);
});

test('moves an item past others in the same group only', () => {
  const items = [
    { id: 'a', group: 1 },
    { id: 'x', group: 2 },
    { id: 'b', group: 1 },
  ];
  const move = (id: string, direction: -1 | 1) =>
    moveWithinGroup(items, id, direction, (a, b) => a.group === b.group)
      .map((item) => item.id)
      .join('');
  expect(move('b', -1)).toBe('bxa');
  expect(move('a', -1)).toBe('axb');
});
