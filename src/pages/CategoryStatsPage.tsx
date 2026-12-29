import { useParams } from 'react-router';
import { PageHeader } from '../components/PageHeader';
import { EmptyState } from '../components/states';
import { Summary } from '../components/Summary';
import { useDemo } from '../demo/store';
import { EntryList } from '../features/entries/EntryList';
import { TrendChart } from '../features/stats/TrendChart';
import { useStatsPeriod } from '../features/stats/useStatsPeriod';
import { monthOf } from '../lib/dates';
import { inRange } from '../lib/entries';
import { formatEuro } from '../lib/money';
import { categoryShares, categoryTrend } from '../lib/stats';

export function CategoryStatsPage() {
  const { categoryId = '' } = useParams();
  const demo = useDemo();
  const { range, title } = useStatsPeriod();
  const category = demo.categories.find(({ id }) => id === categoryId);

  if (!category) {
    return (
      <div className="mx-auto max-w-3xl">
        <PageHeader title="Category" backTo="/stats" />
        <EmptyState title="This category no longer exists" />
      </div>
    );
  }

  const periodEntries = inRange(demo.entries, range);
  const share = categoryShares(periodEntries, category.kind).find(
    (item) => item.categoryId === categoryId,
  );
  // A running year ends in the future, so the trend stops at today.
  const lastDay = range.to < demo.today ? range.to : demo.today;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title={category.name} backTo="/stats" />
      <Summary
        label={title}
        value={formatEuro(share?.cents ?? 0)}
        details={[
          {
            label:
              category.kind === 'expense'
                ? 'Share of expenses'
                : 'Share of income',
            value: `${share?.percent ?? 0} %`,
          },
        ]}
      />
      <TrendChart
        title="Six-month trend"
        months={categoryTrend(demo.entries, categoryId, monthOf(lastDay))}
      />
      <section aria-labelledby="category-entries">
        <h2 id="category-entries" className="px-1 pb-3 font-semibold">
          Entries
        </h2>
        <EntryList
          entries={periodEntries.filter(
            (entry) =>
              entry.type !== 'transfer' && entry.categoryId === categoryId,
          )}
          heading="month"
          emptyTitle="No entries in this period"
        />
      </section>
    </div>
  );
}
