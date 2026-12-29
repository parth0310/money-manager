import { groupByDay, type Entry } from '../../lib/entries';
import { DayEntries } from './DayEntries';

interface EntryListProps {
  entries: Entry[];
  emptyTitle: string;
  /** Off when the list covers a single day that is already named above it. */
  showDayHeadings?: boolean;
}

export function EntryList({
  entries,
  emptyTitle,
  showDayHeadings = true,
}: EntryListProps) {
  if (entries.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-line px-6 py-14 text-center">
        <p className="font-semibold">{emptyTitle}</p>
        <p className="mt-1 text-ink-muted">
          Add an entry with the plus button.
        </p>
      </div>
    );
  }
  return (
    <div className="space-y-6">
      {groupByDay(entries).map((day) => (
        <DayEntries key={day.date} day={day} showHeading={showDayHeadings} />
      ))}
    </div>
  );
}
