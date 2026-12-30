import {
  ACCOUNT_TYPES,
  accountBalance,
  type Account,
} from '../../lib/accounts';
import type { Category } from '../../lib/categories';
import { addMonths, formatMonthName, type IsoDate } from '../../lib/dates';
import {
  filterEntries,
  inRange,
  NO_FILTERS,
  sumEntries,
  type DateRange,
  type Entry,
} from '../../lib/entries';
import { monthContaining, rangeOfMonth } from '../../lib/periods';

export interface ExportData {
  entries: readonly Entry[];
  accounts: readonly Account[];
  categories: readonly Category[];
  monthStartDay: number;
}

export interface ExportChoice extends DateRange {
  accountId: string;
  categoryId: string;
}

/** Money is still in cents here. Each file type turns it into euros. */
export type Cell =
  | { kind: 'text'; value: string }
  | { kind: 'date'; value: IsoDate }
  | { kind: 'money'; cents: number }
  | { kind: 'count'; value: number }
  | null;

export interface Table {
  name: string;
  columns: { title: string; width: number }[];
  rows: Cell[][];
}

/**
 * Excel and similar programs run text that starts with one of these signs as
 * a formula. An apostrophe in front keeps it plain text.
 */
export const escapeFormula = (value: string) =>
  /^\s*[=+\-@]/.test(value) ? `'${value}` : value;

const text = (value: string): Cell => ({
  kind: 'text',
  value: escapeFormula(value),
});
const date = (value: IsoDate): Cell => ({ kind: 'date', value });
const money = (cents: number): Cell => ({ kind: 'money', cents });
const count = (value: number): Cell => ({ kind: 'count', value });
const yesOrNo = (value: boolean) => text(value ? 'Yes' : 'No');

const TYPE_NAMES = {
  expense: 'Expense',
  income: 'Income',
  transfer: 'Transfer',
} as const;

export const chooseEntries = (
  entries: readonly Entry[],
  { from, to, accountId, categoryId }: ExportChoice,
) =>
  filterEntries(inRange(entries, { from, to }), {
    ...NO_FILTERS,
    accountId,
    categoryId,
  });

/** Oldest first, as in an account statement. */
export function entryTable(data: ExportData, choice: ExportChoice): Table {
  const accountNames = new Map(data.accounts.map((a) => [a.id, a.name]));
  const categoryNames = new Map(data.categories.map((c) => [c.id, c.name]));
  return {
    name: 'Transactions',
    columns: [
      { title: 'Date', width: 12 },
      { title: 'Type', width: 10 },
      { title: 'Title', width: 28 },
      { title: 'Category', width: 18 },
      { title: 'Account', width: 16 },
      { title: 'To account', width: 16 },
      { title: 'Amount (EUR)', width: 15 },
      // Separate, so that adding up the amounts gives the right total.
      { title: 'Transferred (EUR)', width: 18 },
      { title: 'Note', width: 32 },
    ],
    rows: chooseEntries(data.entries, choice)
      .reverse()
      .map((entry) => {
        const isTransfer = entry.type === 'transfer';
        return [
          date(entry.date),
          text(TYPE_NAMES[entry.type]),
          text(entry.title),
          isTransfer ? null : text(categoryNames.get(entry.categoryId) ?? ''),
          text(accountNames.get(entry.accountId) ?? ''),
          isTransfer ? text(accountNames.get(entry.toAccountId) ?? '') : null,
          isTransfer
            ? null
            : money(
                entry.type === 'income'
                  ? entry.amountCents
                  : -entry.amountCents,
              ),
          isTransfer ? money(entry.amountCents) : null,
          text(entry.note),
        ];
      }),
  };
}

function monthTable(data: ExportData, choice: ExportChoice): Table {
  const entries = chooseEntries(data.entries, choice);
  const rows: Cell[][] = [];
  // Without entries there is no first and last month.
  const last = entries[0];
  const first = entries.at(-1);
  if (first && last) {
    let month = monthContaining(first.date, data.monthStartDay);
    for (;;) {
      const range = rangeOfMonth(month, data.monthStartDay);
      const { income, expenses, total } = sumEntries(inRange(entries, range));
      rows.push([
        text(`${formatMonthName(month)} ${month.year}`),
        date(range.from),
        date(range.to),
        money(income),
        money(-expenses),
        money(total),
      ]);
      if (range.to >= last.date) break;
      month = addMonths(month, 1);
    }
  }
  return {
    name: 'Monthly summary',
    columns: [
      { title: 'Month', width: 18 },
      { title: 'From', width: 12 },
      { title: 'To', width: 12 },
      { title: 'Income (EUR)', width: 15 },
      { title: 'Expenses (EUR)', width: 15 },
      { title: 'Total (EUR)', width: 15 },
    ],
    rows,
  };
}

function categoryTable(data: ExportData, choice: ExportChoice): Table {
  const entries = chooseEntries(data.entries, choice);
  return {
    name: 'Categories',
    columns: [
      { title: 'Category', width: 20 },
      { title: 'Type', width: 10 },
      { title: 'Entries', width: 10 },
      { title: 'Total (EUR)', width: 15 },
      { title: 'Archived', width: 10 },
    ],
    rows: data.categories.map(({ id, name, kind, archived }) => {
      const own = entries.filter(
        (entry) => entry.type !== 'transfer' && entry.categoryId === id,
      );
      return [
        text(name),
        text(TYPE_NAMES[kind]),
        count(own.length),
        money(sumEntries(own).total),
        yesOrNo(archived),
      ];
    }),
  };
}

/** Balances always include every entry, whatever was chosen. */
function accountTable({ accounts, entries }: ExportData): Table {
  return {
    name: 'Accounts',
    columns: [
      { title: 'Account', width: 20 },
      { title: 'Type', width: 10 },
      { title: 'Starting balance (EUR)', width: 22 },
      { title: 'Current balance (EUR)', width: 22 },
      { title: 'Archived', width: 10 },
    ],
    rows: accounts.map((account) => [
      text(account.name),
      text(
        ACCOUNT_TYPES.find(({ value }) => value === account.type)?.label ?? '',
      ),
      money(account.startingBalanceCents),
      money(accountBalance(account, entries)),
      yesOrNo(account.archived),
    ]),
  };
}

export const allTables = (data: ExportData, choice: ExportChoice): Table[] => [
  entryTable(data, choice),
  monthTable(data, choice),
  categoryTable(data, choice),
  accountTable(data),
];
