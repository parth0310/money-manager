import { createContext, use, useEffect, useState, type ReactNode } from 'react';
import type { Account } from '../lib/accounts';
import type { Category } from '../lib/categories';
import { todayInBerlin, type IsoDate } from '../lib/dates';
import type { Entry, EntryFilters } from '../lib/entries';
import { moveWithinGroup } from '../lib/lists';
import { getDemoHistory } from './entries';
import { DEMO_ACCOUNTS, DEMO_CATEGORIES } from './lists';

export type Theme = 'light' | 'dark' | 'system';

interface DemoState {
  entries: Entry[];
  accounts: Account[];
  categories: Category[];
  lastAccountId: string;
  monthStartDay: number;
  theme: Theme;
}

export const NO_FILTERS: EntryFilters = {
  text: '',
  type: '',
  categoryId: '',
  accountId: '',
  minCents: null,
  maxCents: null,
};

function upsert<T extends { id: string }>(items: T[], item: T): T[] {
  return items.some(({ id }) => id === item.id)
    ? items.map((existing) => (existing.id === item.id ? item : existing))
    : [...items, item];
}

/**
 * Keeps the invented data in memory, so every screen can be tried out.
 * Reloading the page resets it. Phase 3 replaces this with Supabase.
 */
function useDemoState() {
  const [today] = useState<IsoDate>(() => todayInBerlin());
  const [filters, setFilters] = useState(NO_FILTERS);
  const [state, setState] = useState<DemoState>(() => ({
    entries: getDemoHistory(today),
    accounts: DEMO_ACCOUNTS,
    categories: DEMO_CATEGORIES,
    lastAccountId: 'card',
    monthStartDay: 1,
    theme: 'light',
  }));

  const { theme } = state;
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    return () => {
      delete document.documentElement.dataset.theme;
    };
  }, [theme]);

  function update(change: (current: DemoState) => Partial<DemoState>) {
    setState((current) => ({ ...current, ...change(current) }));
  }

  return {
    ...state,
    today,
    filters,
    setFilters,
    saveEntry: (entry: Entry) => {
      update((s) => ({
        entries: upsert(s.entries, entry),
        lastAccountId: entry.accountId,
      }));
    },
    deleteEntry: (id: string) => {
      update((s) => ({ entries: s.entries.filter((e) => e.id !== id) }));
    },
    saveAccount: (account: Account) => {
      update((s) => ({ accounts: upsert(s.accounts, account) }));
    },
    deleteAccount: (id: string) => {
      update((s) => ({ accounts: s.accounts.filter((a) => a.id !== id) }));
    },
    moveAccount: (id: string, direction: -1 | 1) => {
      update((s) => ({
        accounts: moveWithinGroup(
          s.accounts,
          id,
          direction,
          (a, b) => a.type === b.type && a.archived === b.archived,
        ),
      }));
    },
    saveCategory: (category: Category) => {
      update((s) => ({ categories: upsert(s.categories, category) }));
    },
    moveCategory: (id: string, direction: -1 | 1) => {
      update((s) => ({
        categories: moveWithinGroup(
          s.categories,
          id,
          direction,
          (a, b) => a.kind === b.kind && a.archived === b.archived,
        ),
      }));
    },
    /** Moves all entries to another category and removes the empty one. */
    mergeCategory: (fromId: string, intoId: string) => {
      update((s) => ({
        entries: s.entries.map((entry) =>
          entry.type !== 'transfer' && entry.categoryId === fromId
            ? { ...entry, categoryId: intoId }
            : entry,
        ),
        categories: s.categories.filter((c) => c.id !== fromId),
      }));
    },
    setMonthStartDay: (monthStartDay: number) => {
      update(() => ({ monthStartDay }));
    },
    setTheme: (next: Theme) => {
      update(() => ({ theme: next }));
    },
  };
}

const DemoContext = createContext<ReturnType<typeof useDemoState> | null>(null);

export function DemoProvider({ children }: { children: ReactNode }) {
  return <DemoContext value={useDemoState()}>{children}</DemoContext>;
}

export function useDemo() {
  const value = use(DemoContext);
  if (!value) throw new Error('useDemo needs a DemoProvider around it');
  return value;
}
