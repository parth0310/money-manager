import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { getDemoEntries } from '../demo/entries';
import { CalendarView } from '../features/transactions/CalendarView';
import { DailyView } from '../features/transactions/DailyView';
import { MonthlyView } from '../features/transactions/MonthlyView';
import { PeriodNav } from '../features/transactions/PeriodNav';
import { Summary } from '../features/transactions/Summary';
import { ViewSwitch, type View } from '../features/transactions/ViewSwitch';
import {
  addMonths,
  formatMonthName,
  monthOf,
  todayInBerlin,
  type IsoDate,
} from '../lib/dates';
import { sumEntries } from '../lib/entries';

function getYear(year: number, today: IsoDate) {
  return Array.from({ length: 12 }, (_, index) => {
    const month = { year, month: 12 - index };
    return { month, entries: getDemoEntries(month, today) };
  }).filter(({ entries }) => entries.length > 0);
}

export function TransactionsPage() {
  const [today] = useState(() => todayInBerlin());
  const [month, setMonth] = useState(() => monthOf(today));
  const [view, setView] = useState<View>('Daily');

  const isYear = view === 'Monthly';
  const yearMonths = isYear ? getYear(month.year, today) : [];
  const entries = isYear
    ? yearMonths.flatMap((item) => item.entries)
    : getDemoEntries(month, today);

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="sr-only">Transactions</h1>
      <div className="sticky top-0 z-10 -mx-4 space-y-2 bg-surface px-4 pt-[max(0.5rem,env(safe-area-inset-top))] pb-3 lg:mx-0 lg:flex lg:items-center lg:justify-between lg:space-y-0 lg:px-0">
        <PeriodNav
          title={isYear ? String(month.year) : formatMonthName(month)}
          year={isYear ? null : month.year}
          unit={isYear ? 'year' : 'month'}
          onStep={(direction) => {
            setMonth(addMonths(month, isYear ? direction * 12 : direction));
          }}
        />
        <ViewSwitch value={view} onChange={setView} />
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 pt-1 lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-start lg:gap-8 lg:pt-4">
        <div className="lg:sticky lg:top-24 lg:order-last">
          <Summary totals={sumEntries(entries)} />
        </div>
        {view === 'Daily' && <DailyView entries={entries} />}
        {view === 'Calendar' && (
          <CalendarView
            key={`${month.year}-${month.month}`}
            month={month}
            entries={entries}
            today={today}
          />
        )}
        {view === 'Monthly' && (
          <MonthlyView
            months={yearMonths.map((item) => ({
              month: item.month,
              totals: sumEntries(item.entries),
            }))}
            onOpenMonth={(selected) => {
              setMonth(selected);
              setView('Daily');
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
