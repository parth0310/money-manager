import { useState } from 'react';
import {
  addDays,
  dayOf,
  formatLongDate,
  weekdayIndex,
  type IsoDate,
} from '../../lib/dates';
import {
  groupByDay,
  sumEntries,
  type DateRange,
  type Entry,
} from '../../lib/entries';
import { formatCompactEuro, formatEuro } from '../../lib/money';
import { DayEntries } from '../entries/DayEntries';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

interface DayCellProps {
  date: IsoDate;
  entries: Entry[];
  isToday: boolean;
  isSelected: boolean;
  onSelect: () => void;
}

function DayCell(props: DayCellProps) {
  const { date, entries, isToday, isSelected, onSelect } = props;
  const { income, expenses } = sumEntries(entries);
  const label = [
    formatLongDate(date),
    isToday && 'today',
    income > 0 && `income ${formatEuro(income)}`,
    expenses > 0 && `expenses ${formatEuro(expenses)}`,
    entries.length === 0 && 'no entries',
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={isSelected}
      onClick={onSelect}
      className="flex min-h-16 w-full flex-col items-center gap-0.5 rounded-lg py-1 text-[0.6875rem] leading-tight tabular-nums hover:bg-brand-soft aria-pressed:bg-brand-soft aria-pressed:ring-2 aria-pressed:ring-brand lg:min-h-20 lg:text-sm"
    >
      <span
        className={`grid size-6 place-items-center rounded-full text-sm ${
          isToday ? 'bg-brand font-bold text-on-brand' : 'font-medium'
        }`}
      >
        {dayOf(date)}
      </span>
      {income > 0 && (
        <span className="text-income">{formatCompactEuro(income)}</span>
      )}
      {expenses > 0 && (
        <span className="text-expense">{formatCompactEuro(-expenses)}</span>
      )}
    </button>
  );
}

interface CalendarViewProps {
  range: DateRange;
  entries: Entry[];
  today: IsoDate;
}

export function CalendarView({ range, entries, today }: CalendarViewProps) {
  const [selected, setSelected] = useState<IsoDate | null>(null);
  const groups = new Map(groupByDay(entries).map((day) => [day.date, day]));
  const dates: IsoDate[] = [];
  for (let date = range.from; date <= range.to; date = addDays(date, 1)) {
    dates.push(date);
  }
  const firstColumn = weekdayIndex(range.from) + 1;
  const selectedDay = selected ? groups.get(selected) : undefined;

  return (
    <div className="space-y-6">
      <div className="-mx-4 border-y border-line bg-card px-1 py-2 sm:mx-0 sm:rounded-2xl sm:border sm:p-3">
        <div
          aria-hidden
          className="grid grid-cols-7 pb-1 text-center text-xs text-ink-muted"
        >
          {WEEKDAYS.map((name) => (
            <span key={name}>{name}</span>
          ))}
        </div>
        <ol className="grid grid-cols-7">
          {dates.map((date, index) => (
            <li
              key={date}
              style={index === 0 ? { gridColumnStart: firstColumn } : undefined}
            >
              <DayCell
                date={date}
                entries={groups.get(date)?.entries ?? []}
                isToday={date === today}
                isSelected={date === selected}
                onSelect={() => {
                  setSelected(date === selected ? null : date);
                }}
              />
            </li>
          ))}
        </ol>
      </div>
      <div aria-live="polite">
        {selectedDay ? (
          <DayEntries day={selectedDay} />
        ) : (
          <p className="text-center text-ink-muted">
            {selected
              ? `No entries on ${formatLongDate(selected)}.`
              : 'Tap a day to see its entries.'}
          </p>
        )}
      </div>
    </div>
  );
}
