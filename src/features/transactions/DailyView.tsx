import { groupByDay, type Entry } from '../../lib/entries';
import { DayEntries } from './DayEntries';

export function DailyView({ entries }: { entries: Entry[] }) {
  if (entries.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-line px-6 py-14 text-center">
        <p className="font-semibold">No entries this month</p>
        <p className="mt-1 text-ink-muted">
          Add your first one with the plus button.
        </p>
      </div>
    );
  }
  return (
    <div className="space-y-6">
      {groupByDay(entries).map((day) => (
        <DayEntries key={day.date} day={day} />
      ))}
    </div>
  );
}
