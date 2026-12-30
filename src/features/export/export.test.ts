// @vitest-environment node
import { strFromU8, unzipSync } from 'fflate';
import { expect, test } from 'vitest';
import type { Account } from '../../lib/accounts';
import type { Category } from '../../lib/categories';
import type { Entry } from '../../lib/entries';
import { toCsv } from './csv';
import { toExcel } from './excel';
import {
  allTables,
  entryTable,
  escapeFormula,
  type Cell,
  type ExportData,
} from './tables';

const base = { sortOrder: 1, archived: false };
const accounts: Account[] = [
  { ...base, id: 'bank', name: 'Bank', type: 'bank', startingBalanceCents: 0 },
  { ...base, id: 'cash', name: 'Cash', type: 'cash', startingBalanceCents: 5 },
];
const categories: Category[] = [
  {
    ...base,
    id: 'food',
    name: 'Müsli; Käse',
    kind: 'expense',
    icon: 'food',
    color: 'teal',
  },
  {
    ...base,
    id: 'salary',
    name: 'Salary',
    kind: 'income',
    icon: 'money',
    color: 'teal',
  },
];
const entry = { note: '', title: '', accountId: 'bank' };
// Newest first, as everywhere in the app.
const entries: Entry[] = [
  {
    ...entry,
    id: '3',
    type: 'transfer',
    date: '2026-03-01',
    amountCents: 5000,
    toAccountId: 'cash',
  },
  {
    ...entry,
    id: '2',
    type: 'income',
    date: '2026-01-25',
    amountCents: 285_000,
    categoryId: 'salary',
  },
  {
    ...entry,
    id: '1',
    type: 'expense',
    date: '2026-01-24',
    amountCents: 123_456,
    categoryId: 'food',
    title: '=1+1',
    note: 'He said "hi"\nand left',
  },
];
const data: ExportData = { accounts, categories, entries, monthStartDay: 1 };
const all = {
  from: '2026-01-01',
  to: '2026-12-31',
  accountId: '',
  categoryId: '',
};

const plain = (cell: Cell | undefined) => {
  if (!cell) return null;
  return cell.kind === 'money' ? cell.cents : cell.value;
};
const rowsOf = (name: string, more: Partial<ExportData> = {}) =>
  allTables({ ...data, ...more }, all)
    .find((table) => table.name === name)
    ?.rows.map((row) => row.map(plain));

test('the CSV file is what German Excel expects', () => {
  expect(toCsv(entryTable(data, all))).toBe(
    '\uFEFFDate;Type;Title;Category;Account;To account;Amount (EUR);Transferred (EUR);Note\r\n' +
      `24.01.2026;Expense;'=1+1;"Müsli; Käse";Bank;;-1234,56;;"He said ""hi""\nand left"\r\n` +
      '25.01.2026;Income;;Salary;Bank;;2850,00;;\r\n' +
      '01.03.2026;Transfer;;;Bank;Cash;;50,00;\r\n',
  );
});

test.each(['=SUM(A1)', '+49 30', '-5', '@name', ' =1', '\t=1'])(
  'keeps %j from becoming a formula',
  (value) => {
    expect(escapeFormula(value)).toBe(`'${value}`);
  },
);

test('leaves ordinary text alone', () => {
  expect(escapeFormula('Coffee - to go')).toBe('Coffee - to go');
});

test('uses the chosen dates, account and category', () => {
  const ids = (choice: object) =>
    entryTable(data, { ...all, ...choice }).rows.length;
  expect(ids({})).toBe(3);
  expect(ids({ to: '2026-01-31' })).toBe(2);
  expect(ids({ accountId: 'cash' })).toBe(1);
  expect(ids({ categoryId: 'food' })).toBe(1);
});

test('months include empty ones, and transfers never count', () => {
  expect(rowsOf('Monthly summary')).toEqual([
    ['January 2026', '2026-01-01', '2026-01-31', 285_000, -123_456, 161_544],
    ['February 2026', '2026-02-01', '2026-02-28', 0, -0, 0],
    ['March 2026', '2026-03-01', '2026-03-31', 0, -0, 0],
  ]);
});

test('months follow the chosen first day', () => {
  const rows = rowsOf('Monthly summary', { monthStartDay: 25 });
  expect(rows?.map((row) => row.slice(0, 5))).toEqual([
    ['December 2025', '2025-12-25', '2026-01-24', 0, -123_456],
    ['January 2026', '2026-01-25', '2026-02-24', 285_000, -0],
    ['February 2026', '2026-02-25', '2026-03-24', 0, -0],
  ]);
});

test('categories and accounts have the right totals', () => {
  expect(rowsOf('Categories')).toEqual([
    ['Müsli; Käse', 'Expense', 1, -123_456, 'No'],
    ['Salary', 'Income', 1, 285_000, 'No'],
  ]);
  expect(rowsOf('Accounts')).toEqual([
    ['Bank', 'Bank', 0, 156_544, 'No'],
    ['Cash', 'Cash', 5, 5005, 'No'],
  ]);
});

test('the Excel file has real numbers and dates and no formulas', async () => {
  const blob = await toExcel(allTables(data, all));
  const buffer = await new Response(blob).arrayBuffer();
  const files = unzipSync(new Uint8Array(buffer));
  const read = (path: string) => strFromU8(files[path] ?? new Uint8Array());
  const names = [
    ...read('xl/workbook.xml').matchAll(/<sheet [^>]*name="([^"]+)"/g),
  ];
  expect(names.map((match) => match[1])).toEqual([
    'Transactions',
    'Monthly summary',
    'Categories',
    'Accounts',
  ]);
  const sheet = read('xl/worksheets/sheet1.xml');
  // 24 January 2026 as Excel counts days, without a time.
  expect(sheet).toMatch(/<c r="A2"(?![^>]*t="s")[^>]*><v>46046<\/v>/);
  expect(sheet).toMatch(/<c r="G2"(?![^>]*t="s")[^>]*><v>-1234\.56<\/v>/);
  expect(sheet).not.toContain('<f>');
});
