import { use } from 'react';
import { Outlet } from 'react-router';
import { ErrorState, LoadingState } from '../components/states';
import { todayInBerlin } from '../lib/dates';
import { useIsReadOnly } from '../lib/online';
import { describeProblem } from '../lib/problems';
import { BookContext, BookSourceContext } from './context';

/** Opens the screens inside it once the data has arrived. */
export function BookGate() {
  const source = use(BookSourceContext);
  const isReadOnly = useIsReadOnly();
  if (!source) throw new Error('BookGate needs a BookProvider around it');
  const { query, ...rest } = source;
  const { data, error } = query;

  // A failed refresh keeps showing the data that is already there.
  if (!data) {
    if (!error || query.isFetching) return <LoadingState />;
    return (
      <div className="mx-auto max-w-xl pt-4">
        <ErrorState
          text={describeProblem(error).message}
          onRetry={() => {
            void query.refetch();
          }}
        />
      </div>
    );
  }

  const { settings, ...book } = data;
  const active = data.accounts.filter(({ archived }) => !archived);
  const suggested =
    active.find(({ id }) => id === settings.lastAccountId) ?? active[0];
  return (
    <BookContext
      value={{
        ...rest,
        ...book,
        monthStartDay: settings.monthStartDay,
        theme: settings.theme,
        lastBackupAt: settings.lastBackupAt,
        startedAt: settings.startedAt,
        isReadOnly,
        lastAccountId: suggested?.id ?? '',
        // Every refresh draws this again, so the date is right the next day.
        today: todayInBerlin(),
      }}
    >
      <Outlet />
    </BookContext>
  );
}
