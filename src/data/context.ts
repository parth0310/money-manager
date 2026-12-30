import type { UseQueryResult } from '@tanstack/react-query';
import { createContext, use } from 'react';
import type { IsoDate } from '../lib/dates';
import type { EntryFilters } from '../lib/entries';
import type { Actions } from './actions';
import type { Book, Settings } from './book';

export interface BookSource extends Actions {
  query: UseQueryResult<Book>;
  filters: EntryFilters;
  setFilters: (filters: EntryFilters) => void;
}

export interface LoadedBook
  extends
    Omit<Book, 'settings'>,
    Omit<Settings, 'lastAccountId'>,
    Omit<BookSource, 'query'> {
  today: IsoDate;
  /** Without internet, everything can be read but nothing changed. */
  isReadOnly: boolean;
  /** The account to suggest for a new entry. Empty if there is none. */
  lastAccountId: string;
}

export const BookSourceContext = createContext<BookSource | null>(null);
export const BookContext = createContext<LoadedBook | null>(null);

/** The user's saved data and the actions that change it. */
export function useBook(): LoadedBook {
  const book = use(BookContext);
  if (!book) throw new Error('useBook needs a BookGate around it');
  return book;
}
