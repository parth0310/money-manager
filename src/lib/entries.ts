import type { IsoDate } from './dates';

interface EntryBase {
  id: string;
  date: IsoDate;
  /** Always positive. The type decides the direction. */
  amountCents: number;
  title: string;
  note: string;
  accountId: string;
}

export interface CategoryEntry extends EntryBase {
  type: 'expense' | 'income';
  categoryId: string;
}

export interface TransferEntry extends EntryBase {
  type: 'transfer';
  toAccountId: string;
}

export type Entry = CategoryEntry | TransferEntry;
export type EntryType = Entry['type'];

export interface Totals {
  income: number;
  expenses: number;
  total: number;
}

/** Transfers move money between accounts, so they never count here. */
export function sumEntries(entries: readonly Entry[]): Totals {
  let income = 0;
  let expenses = 0;
  for (const entry of entries) {
    if (entry.type === 'income') income += entry.amountCents;
    if (entry.type === 'expense') expenses += entry.amountCents;
  }
  return { income, expenses, total: income - expenses };
}

export interface DayGroup {
  date: IsoDate;
  entries: Entry[];
}

/** Groups entries by day, newest day first. */
export function groupByDay(entries: readonly Entry[]): DayGroup[] {
  const days = new Map<IsoDate, Entry[]>();
  for (const entry of entries) {
    const day = days.get(entry.date);
    if (day) day.push(entry);
    else days.set(entry.date, [entry]);
  }
  return [...days]
    .map(([date, dayEntries]) => ({ date, entries: dayEntries }))
    .sort((a, b) => b.date.localeCompare(a.date));
}

export interface DateRange {
  from: IsoDate;
  to: IsoDate;
}

export const inRange = (entries: readonly Entry[], { from, to }: DateRange) =>
  entries.filter((entry) => entry.date >= from && entry.date <= to);

export interface EntryFilters {
  text: string;
  type: EntryType | '';
  categoryId: string;
  accountId: string;
  minCents: number | null;
  maxCents: number | null;
}

export const NO_FILTERS: EntryFilters = {
  text: '',
  type: '',
  categoryId: '',
  accountId: '',
  minCents: null,
  maxCents: null,
};

export function filterEntries(
  entries: readonly Entry[],
  filters: EntryFilters,
): Entry[] {
  const text = filters.text.trim().toLowerCase();
  return entries.filter((entry) => {
    const { amountCents, title, note } = entry;
    if (text && !`${title}\n${note}`.toLowerCase().includes(text)) return false;
    if (filters.type && entry.type !== filters.type) return false;
    if (
      filters.categoryId &&
      (entry.type === 'transfer' || entry.categoryId !== filters.categoryId)
    ) {
      return false;
    }
    if (filters.accountId && !usesAccount(entry, filters.accountId)) {
      return false;
    }
    if (filters.minCents !== null && amountCents < filters.minCents) {
      return false;
    }
    return filters.maxCents === null || amountCents <= filters.maxCents;
  });
}

export const usesAccount = (entry: Entry, accountId: string) =>
  entry.accountId === accountId ||
  (entry.type === 'transfer' && entry.toAccountId === accountId);
