import { Link } from 'react-router';
import { CategoryIcon } from '../../components/CategoryIcon';
import { cardClass } from '../../components/styles';
import { useBook } from '../../data/context';
import { entryEffect } from '../../lib/accounts';
import {
  dayOf,
  formatLongDate,
  formatMonthName,
  formatWeekday,
  monthOf,
} from '../../lib/dates';
import { sumEntries, type DayGroup, type Entry } from '../../lib/entries';
import { formatEuro, formatSignedEuro } from '../../lib/money';

interface EntryRowProps {
  entry: Entry;
  /** Shows a transfer as money in or out of this account. */
  accountId?: string;
}

function EntryRow({ entry, accountId }: EntryRowProps) {
  const { accounts, categories } = useBook();
  const accountName = (id: string) =>
    accounts.find((account) => account.id === id)?.name ?? 'Deleted account';

  const category =
    entry.type === 'transfer'
      ? undefined
      : categories.find((item) => item.id === entry.categoryId);
  const kind =
    entry.type === 'transfer' ? 'Transfer' : (category?.name ?? 'No category');
  const place =
    entry.type === 'transfer'
      ? `${accountName(entry.accountId)} → ${accountName(entry.toAccountId)}`
      : accountName(entry.accountId);

  let amount = formatEuro(entry.amountCents);
  if (accountId) amount = formatSignedEuro(entryEffect(entry, accountId));
  else if (entry.type === 'income') amount = `+${amount}`;
  else if (entry.type === 'expense') amount = `−${amount}`;

  const amountColor = {
    income: 'text-income',
    expense: '',
    transfer: 'text-ink-muted',
  }[entry.type];

  return (
    <li>
      <Link
        to={`/entry/${entry.id}`}
        className="flex min-h-16 items-center gap-3 px-3 py-2.5 -outline-offset-2 hover:bg-brand-soft sm:px-4"
      >
        <CategoryIcon
          icon={
            entry.type === 'transfer' ? 'transfer' : (category?.icon ?? 'other')
          }
          color={category?.color}
        />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">
            {entry.title || entry.note || kind}{' '}
          </span>
          <span className="block truncate text-sm text-ink-muted">
            {kind} · {place}{' '}
          </span>
        </span>
        <span
          className={`font-semibold whitespace-nowrap tabular-nums ${amountColor}`}
        >
          {amount}
        </span>
      </Link>
    </li>
  );
}

function DayHeading({ day, showMonth }: { day: DayGroup; showMonth: boolean }) {
  const { income, expenses } = sumEntries(day.entries);
  const month = monthOf(day.date);
  return (
    <div className="flex items-baseline gap-2 px-1 pb-2">
      <h3 className="flex items-baseline gap-2">
        <span className="text-2xl font-bold tabular-nums">
          {dayOf(day.date)}
        </span>{' '}
        <span className="text-sm text-ink-muted">
          {showMonth
            ? `${formatMonthName(month)} ${month.year}`
            : formatWeekday(day.date)}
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
  );
}

export interface DayEntriesProps {
  day: DayGroup;
  heading?: 'weekday' | 'month' | 'none';
  accountId?: string;
}

export function DayEntries({
  day,
  heading = 'weekday',
  accountId,
}: DayEntriesProps) {
  return (
    <section aria-label={formatLongDate(day.date)}>
      {heading !== 'none' && (
        <DayHeading day={day} showMonth={heading === 'month'} />
      )}
      <ul className={cardClass}>
        {day.entries.map((entry) => (
          <EntryRow key={entry.id} entry={entry} accountId={accountId} />
        ))}
      </ul>
    </section>
  );
}
