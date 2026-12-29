import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { getDemoEntries } from '../demo/entries';
import { CalendarView } from '../features/transactions/CalendarView';
import { EntryList } from '../features/transactions/EntryList';
import { PeriodNav } from '../features/transactions/PeriodNav';
import { Summary } from '../features/transactions/Summary';
import { ViewSwitch, type View } from '../features/transactions/ViewSwitch';
import { YearlyView } from '../features/transactions/YearlyView';
import {
  addDays,
  formatMonthName,
  formatShortDate,
  monthOf,
  shiftMonths,
  todayInBerlin,
  toIsoDate,
  type IsoDate,
} from '../lib/dates';
import { sumEntries } from '../lib/entries';

function getYear(year: number, today: IsoDate) {
  return Array.from({ length: 12 }, (_, index) => {
    const month = { year, month: 12 - index };
    return { month, entries: getDemoEntries(month, today) };
  }).filter(({ entries }) => entries.length > 0);
}

/** The heading, arrow step and entries that belong to each view. */
function getPeriod(view: View, date: IsoDate, today: IsoDate) {
  const month = monthOf(date);
  switch (view) {
    case 'Daily':
      return {
        unit: 'day' as const,
        title: formatShortDate(date),
        year: month.year,
        summaryLabel: date === today ? 'Total today' : 'Total this day',
        entries: getDemoEntries(month, today).filter(
          (entry) => entry.date === date,
        ),
        step: (count: number) => addDays(date, count),
      };
    case 'Yearly':
      return {
        unit: 'year' as const,
        title: String(month.year),
        summaryLabel: `Total ${month.year}`,
        entries: getYear(month.year, today).flatMap((item) => item.entries),
        step: (count: number) => shiftMonths(date, count * 12),
      };
    case 'Monthly':
    case 'Calendar':
      return {
        unit: 'month' as const,
        title: formatMonthName(month),
        year: month.year,
        summaryLabel: `Total ${formatMonthName(month)}`,
        entries: getDemoEntries(month, today),
        step: (count: number) => shiftMonths(date, count),
      };
  }
}

export function TransactionsPage() {
  const [today] = useState(() => todayInBerlin());
  const [date, setDate] = useState(today);
  const [view, setView] = useState<View>('Monthly');

  const month = monthOf(date);
  const period = getPeriod(view, date, today);

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="sr-only">Transactions</h1>
      <div className="sticky top-0 z-10 -mx-4 space-y-2 bg-surface px-4 pt-[max(0.5rem,env(safe-area-inset-top))] pb-3 lg:mx-0 lg:flex lg:items-center lg:justify-between lg:space-y-0 lg:px-0">
        <PeriodNav
          title={period.title}
          year={period.year}
          unit={period.unit}
          onStep={(direction) => {
            setDate(period.step(direction));
          }}
        />
        <ViewSwitch value={view} onChange={setView} />
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 pt-1 lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-start lg:gap-8 lg:pt-4">
        <div className="lg:sticky lg:top-24 lg:order-last">
          <Summary
            label={period.summaryLabel}
            totals={sumEntries(period.entries)}
          />
        </div>
        {view === 'Daily' && (
          <EntryList
            entries={period.entries}
            emptyTitle="No entries on this day"
            showDayHeadings={false}
          />
        )}
        {view === 'Monthly' && (
          <EntryList
            entries={period.entries}
            emptyTitle="No entries this month"
          />
        )}
        {view === 'Calendar' && (
          <CalendarView
            key={toIsoDate(month, 1)}
            month={month}
            entries={period.entries}
            today={today}
          />
        )}
        {view === 'Yearly' && (
          <YearlyView
            months={getYear(month.year, today).map((item) => ({
              month: item.month,
              totals: sumEntries(item.entries),
            }))}
            onOpenMonth={(selected) => {
              setDate(toIsoDate(selected, 1));
              setView('Monthly');
              window.scrollTo(0, 0);
            }}
          />
        )}
      </div>

      <Link
        to="/entry/new"
        aria-label="Add entry"
        className="fixed right-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-20 grid size-14 place-items-center rounded-full bg-brand text-on-brand shadow-lg hover:bg-brand-strong lg:hidden"
      >
        <Plus aria-hidden size={28} />
      </Link>
    </div>
  );
}
