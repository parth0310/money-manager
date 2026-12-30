import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from '@tanstack/react-query';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useAuth } from '../features/auth/context';
import { NO_FILTERS } from '../lib/entries';
import { describeProblem, SIGN_IN_AGAIN } from '../lib/problems';
import { supabase } from '../lib/supabase';
import { BOOK_KEY, createActions } from './actions';
import { fetchBook } from './book';
import { BookSourceContext } from './context';

/**
 * Loads the signed-in user's data and keeps it in memory. It is created anew
 * for every user, so nothing can carry over from the person before.
 */
export function BookProvider({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // Supabase already repeats failed reads by itself.
            retry: false,
            // Fails with a message instead of waiting silently when offline.
            networkMode: 'always',
            // Refreshes when the app is opened again, but not on every tap.
            staleTime: 5_000,
          },
        },
      }),
  );
  return (
    <QueryClientProvider client={client}>
      <BookLoader client={client}>{children}</BookLoader>
    </QueryClientProvider>
  );
}

function BookLoader(props: { client: QueryClient; children: ReactNode }) {
  const { client, children } = props;
  const { user, signOut } = useAuth();
  const [filters, setFilters] = useState(NO_FILTERS);
  const query = useQuery({
    queryKey: BOOK_KEY,
    queryFn: () => fetchBook(supabase),
  });
  const actions = useMemo(
    () => createActions(supabase, client, user.id),
    [client, user.id],
  );

  const { error } = query;
  useEffect(() => {
    if (error && describeProblem(error).signInAgain) {
      void signOut('local', SIGN_IN_AGAIN);
    }
    // Only a new error matters, not a new signOut function.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [error]);

  const theme = query.data?.settings.theme ?? 'light';
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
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
