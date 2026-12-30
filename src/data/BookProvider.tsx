import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from '@tanstack/react-query';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useAuth } from '../features/auth/context';
import { NO_FILTERS } from '../lib/entries';
import { reportServer } from '../lib/online';
import { describeProblem, neverArrived, SIGN_IN_AGAIN } from '../lib/problems';
import { supabase } from '../lib/supabase';
import { BOOK_KEY, createActions } from './actions';
import { fetchBook } from './book';
import { BookSourceContext } from './context';
import { saveDeviceCopy } from './deviceCopy';

/** How often to look whether the server answers again. */
const RETRY_MS = 10_000;

/**
 * Loads the signed-in user's data and keeps it in memory. It is created anew
 * for every user, so nothing can carry over from the person before.
 */
export function BookProvider({ children }: { children: ReactNode }) {
  const { copy } = useAuth();
  const [client] = useState(() => {
    const created = new QueryClient({
      defaultOptions: {
        queries: {
          // Supabase already repeats failed reads by itself.
          retry: false,
          // Fails with a message instead of waiting silently when offline.
          networkMode: 'always',
          // Refreshes when the app is opened again, but not on every tap.
          staleTime: 5_000,
          refetchOnReconnect: true,
        },
      },
    });
    if (copy) {
      created.setQueryData(BOOK_KEY, copy.book, { updatedAt: copy.savedAt });
    }
    return created;
  });
  return (
    <QueryClientProvider client={client}>
      <BookLoader client={client}>{children}</BookLoader>
    </QueryClientProvider>
  );
}

function BookLoader(props: { client: QueryClient; children: ReactNode }) {
  const { client, children } = props;
  const { user, displayName, signOut, copy } = useAuth();
  const [filters, setFilters] = useState(NO_FILTERS);
  const query = useQuery({
    queryKey: BOOK_KEY,
    queryFn: () => fetchBook(supabase),
    // The copy on this device may be old, however new it looks.
    refetchOnMount: 'always',
    // Returns to normal by itself once the server answers again.
    refetchInterval: ({ state }) =>
      state.error && neverArrived(state.error) ? RETRY_MS : false,
  });
  const actions = useMemo(
    () => createActions(supabase, client, user.id),
    [client, user.id],
  );

  const { data, dataUpdatedAt, error } = query;
  useEffect(() => {
    const isCopy = data === copy?.book && dataUpdatedAt === copy?.savedAt;
    if (!data || isCopy) return;
    void saveDeviceCopy({
      userId: user.id,
      displayName,
      savedAt: dataUpdatedAt,
      book: data,
    });
  }, [data, dataUpdatedAt, copy, user.id, displayName]);

  useEffect(() => {
    if (error && describeProblem(error).signInAgain) {
      void signOut('local', SIGN_IN_AGAIN);
    }
    // Only a new error matters, not a new signOut function.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [error]);

  const isReachable = !error || !neverArrived(error);
  useEffect(() => {
    reportServer(isReachable);
    return () => {
      reportServer(true);
    };
  }, [isReachable]);

  const theme = data?.settings.theme ?? 'light';
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    // Colors the status bar of the installed app like the screen.
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute(
        'content',
        getComputedStyle(document.body).backgroundColor,
      );
    return () => {
      delete document.documentElement.dataset.theme;
    };
  }, [theme]);

  return (
    <BookSourceContext value={{ ...actions, query, filters, setFilters }}>
      {children}
    </BookSourceContext>
  );
}
