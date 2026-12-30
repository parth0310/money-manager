import { CloudOff } from 'lucide-react';
import { use } from 'react';
import { BookSourceContext } from '../data/context';
import { formatMoment } from '../lib/dates';
import { useIsOffline } from '../lib/online';

/** Says when the screen may be out of date, and why. */
export function ConnectionNote() {
  const query = use(BookSourceContext)?.query;
  const isOffline = useIsOffline();
  const hasOldData = Boolean(query?.data && query.error);
  const from = query?.data
    ? `You see your data from ${formatMoment(query.dataUpdatedAt)}.`
    : '';

  return (
    <div role="status">
      {(isOffline || hasOldData) && (
        <div className="mx-auto mt-2 flex max-w-xl items-center gap-3 rounded-xl bg-track px-3 py-2.5 text-sm">
          <CloudOff aria-hidden className="shrink-0" size={20} />
          <p className="min-w-0 flex-1">
            {isOffline
              ? `You are offline. ${from} You can read everything, but not change it.`
              : `The newest data could not be loaded. ${from}`}
          </p>
          {!isOffline && (
            <button
              type="button"
              className="min-h-11 shrink-0 px-2 font-semibold underline underline-offset-4"
              onClick={() => {
                void query?.refetch();
              }}
            >
              Try again
            </button>
          )}
        </div>
      )}
    </div>
  );
}
