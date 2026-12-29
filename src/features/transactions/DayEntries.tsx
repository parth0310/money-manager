import { CategoryIcon } from '../../components/CategoryIcon';
import { dayOf, formatLongDate, formatWeekday } from '../../lib/dates';
import { sumEntries, type DayGroup, type Entry } from '../../lib/entries';
import { formatEuro, formatSignedEuro } from '../../lib/money';

function EntryAmount({ entry }: { entry: Entry }) {
  if (entry.type === 'transfer') {
    return (
      <span className="text-ink-muted">{formatEuro(entry.amountCents)}</span>
    );
  }
  return entry.type === 'income' ? (
    <span className="text-income">{formatSignedEuro(entry.amountCents)}</span>
  ) : (
    <span>{formatSignedEuro(-entry.amountCents)}</span>
  );
}

function EntryRow({ entry }: { entry: Entry }) {
  const isTransfer = entry.type === 'transfer';
  const details = isTransfer
    ? `Transfer · ${entry.account} → ${entry.toAccount}`
    : `${entry.category} · ${entry.account}`;

  return (
    <li className="flex min-h-16 items-center gap-3 px-3 py-2.5 sm:px-4">
      <CategoryIcon name={isTransfer ? 'Transfer' : entry.category} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{entry.title}</span>
        <span className="block truncate text-sm text-ink-muted">{details}</span>
      </span>
      <span className="font-semibold whitespace-nowrap tabular-nums">
        <EntryAmount entry={entry} />
      </span>
    </li>
  );
}

interface DayEntriesProps {
  day: DayGroup;
  showHeading?: boolean;
}

export function DayEntries({ day, showHeading = true }: DayEntriesProps) {
  const { income, expenses } = sumEntries(day.entries);

  return (
    <section aria-label={formatLongDate(day.date)}>
      {showHeading && (
        <div className="flex items-baseline gap-2 px-1 pb-2">
          <h3 className="flex items-baseline gap-2">
            <span className="text-2xl font-bold tabular-nums">
              {dayOf(day.date)}
            </span>{' '}
            <span className="text-sm text-ink-muted">
              {formatWeekday(day.date)}
            </span>
          </h3>
          <p className="ml-auto flex flex-wrap justify-end gap-x-3 text-sm tabular-nums">
            {income > 0 && (
              <span className="text-income">
                <span className="sr-only">Income </span>
                {formatSignedEuro(income)}
              </span>
            )}
            {expenses > 0 && (
              <span className="text-expense">
                <span className="sr-only">Expenses </span>
                {formatSignedEuro(-expenses)}
              </span>
            )}
          </p>
        </div>
      )}
      <ul className="divide-y divide-line rounded-2xl border border-line bg-card">
        {day.entries.map((entry) => (
          <EntryRow key={entry.id} entry={entry} />
        ))}
      </ul>
    </section>
  );
}
