import type { IsoDate } from './dates';

interface EntryBase {
  id: string;
  date: IsoDate;
  /** Always positive. The type decides the direction. */
  amountCents: number;
  title: string;
  account: string;
}

export interface CategoryEntry extends EntryBase {
  type: 'expense' | 'income';
  category: string;
}

export interface TransferEntry extends EntryBase {
  type: 'transfer';
  toAccount: string;
}

export type Entry = CategoryEntry | TransferEntry;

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
