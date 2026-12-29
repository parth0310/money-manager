import { expect, test } from 'vitest';
import {
  entrySchema,
  toEntry,
  toFormValues,
  type EntryFormValues,
} from './entryForm';

const expense: EntryFormValues = {
  type: 'expense',
  amount: '12,50',
  date: '2026-12-29',
  categoryId: 'gym',
  accountId: 'bank',
  toAccountId: '',
  title: '',
  note: '',
};

const errorFields = (values: EntryFormValues) =>
  entrySchema.safeParse(values).error?.issues.map(({ path }) => path[0]) ?? [];

test('accepts a complete entry and keeps it unchanged when edited', () => {
  expect(errorFields(expense)).toEqual([]);
  expect(toFormValues(toEntry('1', expense))).toEqual(expense);
});

test('rejects missing or impossible values', () => {
  expect(errorFields({ ...expense, amount: '0' })).toEqual(['amount']);
  expect(errorFields({ ...expense, amount: '1,234' })).toEqual(['amount']);
  expect(errorFields({ ...expense, categoryId: '' })).toEqual(['categoryId']);
  expect(errorFields({ ...expense, date: '2026-02-30' })).toEqual(['date']);
});

test('rejects a transfer to the same account', () => {
  const transfer = { ...expense, type: 'transfer' as const };
  expect(errorFields({ ...transfer, toAccountId: 'bank' })).toEqual([
    'toAccountId',
  ]);
  expect(errorFields({ ...transfer, toAccountId: '' })).toEqual([
    'toAccountId',
  ]);
  expect(errorFields({ ...transfer, toAccountId: 'cash' })).toEqual([]);
});
