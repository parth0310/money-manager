import { Search } from 'lucide-react';
import { Link } from 'react-router';
import { AddEntryButton } from '../components/AddEntryButton';
import { PeriodNav } from '../components/PeriodNav';
import { SegmentedControl } from '../components/SegmentedControl';
import { Summary } from '../components/Summary';
import { useQueryState } from '../components/useQueryState';
import { useBook } from '../data/context';
import { BackupReminder } from '../features/backup/BackupReminder';
import { EntryList } from '../features/entries/EntryList';
import { CalendarView } from '../features/transactions/CalendarView';
import { YearlyView } from '../features/transactions/YearlyView';
import {
  addDays,
  formatMonthName,
  formatRange,
  formatShortDate,
  monthOf,
  type IsoDate,
} from '../lib/dates';
import {
  inRange,
  sumEntries,
  type DateRange,
  type Entry,
} from '../lib/entries';
import { formatSignedEuro } from '../lib/money';
import {
  getRange,
  monthContaining,
  rangeOfMonth,
  shiftPeriod,
  startOfMonth,
} from '../lib/periods';

const VIEWS = ['Daily', 'Monthly', 'Yearly', 'Calendar'] as const;
type View = (typeof VIEWS)[number];

/** The heading, dates and arrow step that belong to each view. */
function getPeriod(
  view: View,
  date: IsoDate,
  today: IsoDate,
  startDay: number,
) {
  const month = monthContaining(date, startDay);
  const detail = ({ from, to }: DateRange) =>
    startDay > 1 ? formatRange(from, to) : undefined;
  switch (view) {
    case 'Daily':
      return {
        unit: 'day' as const,
        title: formatShortDate(date),
        year: monthOf(date).year,
        detail: undefined,
        summaryLabel: date === today ? 'Total today' : 'Total this day',
        range: { from: date, to: date },
        step: (count: number) => addDays(date, count),
      };
    case 'Yearly': {
      const range = getRange('year', date, startDay);
      return {
        unit: 'year' as const,
        title: String(month.year),
        summaryLabel: `Total ${month.year}`,
        detail: detail(range),
        range,
        step: (count: number) => shiftPeriod('year', date, count, startDay),
      };
    }
    case 'Monthly':
    case 'Calendar': {
      const range = getRange('month', date, startDay);
      return {
        unit: 'month' as const,
        title: formatMonthName(month),
        year: month.year,
        summaryLabel: `Total ${formatMonthName(month)}`,
        detail: detail(range),
        range,
        step: (count: number) => shiftPeriod('month', date, count, startDay),
      };
    }
  }
}

/** Totals for each month that has entries, newest first. */
function getMonths(year: number, entries: Entry[], startDay: number) {
  return Array.from({ length: 12 }, (_, index) => {
    const month = { year, month: 12 - index };
    const monthEntries = inRange(entries, rangeOfMonth(month, startDay));
    return {
      month,
      count: monthEntries.length,
      totals: sumEntries(monthEntries),
    };
  }).filter(({ count }) => count > 0);
}

export function TransactionsPage() {
  const book = useBook();
  const { setQuery, oneOf, dateOr } = useQueryState();
  const view = oneOf('view', VIEWS, 'Monthly');
  const date = dateOr('date', book.today);

  const { monthStartDay } = book;
  const month = monthContaining(date, monthStartDay);
  const period = getPeriod(view, date, book.today, monthStartDay);
  const entries = inRange(book.entries, period.range);
  const totals = sumEntries(entries);

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="sr-only">Transactions</h1>
      <div className="sticky top-0 z-10 -mx-4 space-y-2 bg-surface px-4 pt-[max(0.5rem,env(safe-area-inset-top))] pb-3 lg:mx-0 lg:flex lg:items-center lg:gap-4 lg:space-y-0 lg:px-0">
        <div className="flex flex-1 items-center">
          <PeriodNav
            title={period.title}
            year={period.year}
            detail={period.detail}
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
      <BackupReminder />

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
            key={period.range.from}
            range={period.range}
            entries={entries}
            today={book.today}
          />
        )}
        {view === 'Yearly' && (
          <YearlyView
            months={getMonths(month.year, entries, monthStartDay)}
            onOpenMonth={(selected) => {
              setQuery({
                view: 'Monthly',
                date: startOfMonth(selected, monthStartDay),
              });
              window.scrollTo(0, 0);
            }}
          />
        )}
      </div>

      <AddEntryButton query={view === 'Daily' ? `?date=${date}` : ''} />
    </div>
  );
}
