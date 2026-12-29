import { useState } from 'react';
import { EmptyState } from '../../components/states';
import { secondaryButton } from '../../components/styles';
import { groupByDay, type Entry } from '../../lib/entries';
import { DayEntries, type DayEntriesProps } from './DayEntries';

const DAYS_PER_PAGE = 31;

interface EntryListProps extends Pick<
  DayEntriesProps,
  'heading' | 'accountId'
> {
  entries: Entry[];
  emptyTitle: string;
  emptyText?: string;
}

export function EntryList(props: EntryListProps) {
  const { entries, emptyTitle, emptyText, heading, accountId } = props;
  const [limit, setLimit] = useState(DAYS_PER_PAGE);
  const days = groupByDay(entries);

  if (days.length === 0) {
    return (
      <EmptyState title={emptyTitle}>
        {emptyText ?? 'Add an entry with the plus button.'}
      </EmptyState>
    );
  }
  return (
    <div className="space-y-6">
      {days.slice(0, limit).map((day) => (
        <DayEntries
          key={day.date}
          day={day}
          heading={heading}
          accountId={accountId}
        />
      ))}
      {days.length > limit && (
        <button
          type="button"
          className={`${secondaryButton} w-full`}
          onClick={() => {
            setLimit(limit + DAYS_PER_PAGE);
          }}
        >
          Show older entries
        </button>
      )}
    </div>
  );
}
