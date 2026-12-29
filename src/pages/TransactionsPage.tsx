import { Search } from 'lucide-react';
import { Link } from 'react-router';
import { AddEntryButton } from '../components/AddEntryButton';
import { PeriodNav } from '../components/PeriodNav';
import { SegmentedControl } from '../components/SegmentedControl';
import { Summary } from '../components/Summary';
import { useQueryState } from '../components/useQueryState';
import { useDemo } from '../demo/store';
import { EntryList } from '../features/entries/EntryList';
import { CalendarView } from '../features/transactions/CalendarView';
import { YearlyView } from '../features/transactions/YearlyView';
import {
  addDays,
  formatMonthName,
  formatShortDate,
  monthOf,
  shiftMonths,
  toIsoDate,
  type IsoDate,
} from '../lib/dates';
import { inRange, sumEntries, type Entry } from '../lib/entries';
import { formatSignedEuro } from '../lib/money';
import { getRange } from '../lib/stats';

const VIEWS = ['Daily', 'Monthly', 'Yearly', 'Calendar'] as const;
type View = (typeof VIEWS)[number];

/** The heading, dates and arrow step that belong to each view. */
function getPeriod(view: View, date: IsoDate, today: IsoDate) {
  const month = monthOf(date);
  switch (view) {
    case 'Daily':
      return {
        unit: 'day' as const,
        title: formatShortDate(date),
        year: month.year,
        summaryLabel: date === today ? 'Total today' : 'Total this day',
        range: { from: date, to: date },
        step: (count: number) => addDays(date, count),
      };
    case 'Yearly':
      return {
        unit: 'year' as const,
        title: String(month.year),
        summaryLabel: `Total ${month.year}`,
        range: getRange('year', date),
        step: (count: number) => shiftMonths(date, count * 12),
      };
    case 'Monthly':
    case 'Calendar':
      return {
        unit: 'month' as const,
        title: formatMonthName(month),
        year: month.year,
        summaryLabel: `Total ${formatMonthName(month)}`,
        range: getRange('month', date),
        step: (count: number) => shiftMonths(date, count),
      };
  }
}

/** Totals for each month that has entries, newest first. */
function getMonths(year: number, entries: Entry[]) {
  return Array.from({ length: 12 }, (_, index) => {
    const month = { year, month: 12 - index };
    const monthEntries = inRange(
      entries,
      getRange('month', toIsoDate(month, 1)),
    );
    return {
      month,
      count: monthEntries.length,
      totals: sumEntries(monthEntries),
    };
  }).filter(({ count }) => count > 0);
}

export function TransactionsPage() {
  const demo = useDemo();
  const { setQuery, oneOf, dateOr } = useQueryState();
  const view = oneOf('view', VIEWS, 'Monthly');
  const date = dateOr('date', demo.today);

  const month = monthOf(date);
  const period = getPeriod(view, date, demo.today);
  const entries = inRange(demo.entries, period.range);
  const totals = sumEntries(entries);

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="sr-only">Transactions</h1>
      <div className="sticky top-0 z-10 -mx-4 space-y-2 bg-surface px-4 pt-[max(0.5rem,env(safe-area-inset-top))] pb-3 lg:mx-0 lg:flex lg:items-center lg:gap-4 lg:space-y-0 lg:px-0">
        <div className="flex flex-1 items-center">
          <PeriodNav
            title={period.title}
            year={period.year}
            unit={period.unit}
            onStep={(direction) => {
              setQuery({ date: period.step(direction) });
            }}
          />
          <Link
            to="/search"
            aria-label="Search and filter"
            className="grid size-11 shrink-0 place-items-center rounded-full text-brand hover:bg-brand-soft"
          >
            <Search aria-hidden size={22} />
          </Link>
        </div>
        <SegmentedControl
          label="View"
          options={VIEWS.map((value) => ({ value, label: value }))}
          value={view}
          onChange={(next) => {
            setQuery({ view: next });
          }}
          className="lg:w-96"
        />
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 pt-1 lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-start lg:gap-8 lg:pt-4">
        <div className="lg:sticky lg:top-24 lg:order-last">
          <Summary
            label={period.summaryLabel}
            value={formatSignedEuro(totals.total)}
            details={[
              { label: 'Income', value: formatSignedEuro(totals.income) },
              { label: 'Expenses', value: formatSignedEuro(-totals.expenses) },
            ]}
          />
        </div>
        {view === 'Daily' && (
          <EntryList
            entries={entries}
            emptyTitle="No entries on this day"
            heading="none"
          />
        )}
        {view === 'Monthly' && (
          <EntryList entries={entries} emptyTitle="No entries this month" />
        )}
        {view === 'Calendar' && (
          <CalendarView
            key={toIsoDate(month, 1)}
            month={month}
            entries={entries}
            today={demo.today}
          />
        )}
        {view === 'Yearly' && (
          <YearlyView
            months={getMonths(month.year, entries)}
            onOpenMonth={(selected) => {
              setQuery({ view: 'Monthly', date: toIsoDate(selected, 1) });
              window.scrollTo(0, 0);
            }}
          />
        )}
      </div>

      <AddEntryButton query={view === 'Daily' ? `?date=${date}` : ''} />
    </div>
  );
}
