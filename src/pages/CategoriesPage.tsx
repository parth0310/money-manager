import { ChevronRight, Plus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { CategoryIcon } from '../components/CategoryIcon';
import { MoveButtons } from '../components/MoveButtons';
import { PageHeader } from '../components/PageHeader';
import { SegmentedControl } from '../components/SegmentedControl';
import {
  cardClass,
  primaryButton,
  secondaryButton,
} from '../components/styles';
import { useQueryState } from '../components/useQueryState';
import { useBook } from '../data/context';
import { useAction } from '../data/useAction';
import type { Category } from '../lib/categories';

interface CategoryListProps {
  categories: Category[];
  isReordering: boolean;
}

function CategoryList({ categories, isReordering }: CategoryListProps) {
  const { moveCategory } = useBook();
  const { runQuietly, isBlocked } = useAction();
  return (
    <ul className={cardClass}>
      {categories.map((category, index) => {
        const content = (
          <>
            <CategoryIcon icon={category.icon} color={category.color} />
            <span className="min-w-0 flex-1 truncate font-medium">
              {category.name}
            </span>
          </>
        );
        const rowClass = 'flex min-h-14 items-center gap-3 px-3 sm:px-4';
        return (
          <li key={category.id}>
            {isReordering ? (
              <div className={rowClass}>
                {content}
                <MoveButtons
                  name={category.name}
                  isFirst={index === 0}
                  isLast={index === categories.length - 1}
                  isBlocked={isBlocked}
                  onMove={(direction) => {
                    runQuietly(() => moveCategory(category.id, direction));
                  }}
                />
              </div>
            ) : (
              <Link
                to={`/more/categories/${category.id}`}
                className={`${rowClass} py-2 -outline-offset-2 hover:bg-brand-soft`}
              >
                {content}
                <ChevronRight
                  aria-hidden
                  className="text-ink-muted"
                  size={20}
                />
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function CategoriesPage() {
  const { categories } = useBook();
  const { setQuery, oneOf } = useQueryState();
  const [isReordering, setIsReordering] = useState(false);
  const kind = oneOf('kind', ['expense', 'income'], 'expense');
  const visible = categories.filter((category) => category.kind === kind);
  const archived = visible.filter((category) => category.archived);

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <PageHeader title="Categories" backTo="/more" />
      <SegmentedControl
        label="Type"
        options={[
          { value: 'expense', label: 'Expenses' },
          { value: 'income', label: 'Income' },
        ]}
        value={kind}
        onChange={(next) => {
          setQuery({ kind: next });
        }}
      />
      <CategoryList
        categories={visible.filter((category) => !category.archived)}
        isReordering={isReordering}
      />
      {archived.length > 0 && (
        <section aria-labelledby="archived">
          <h2 id="archived" className="px-1 pb-2 font-semibold">
            Archived
          </h2>
          <CategoryList categories={archived} isReordering={false} />
        </section>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <Link
          to={`/more/categories/new?kind=${kind}`}
          className={primaryButton}
        >
          <Plus aria-hidden size={20} />
          Add category
        </Link>
        <button
          type="button"
          aria-pressed={isReordering}
          className={secondaryButton}
          onClick={() => {
            setIsReordering(!isReordering);
          }}
        >
          {isReordering ? 'Done' : 'Change order'}
        </button>
      </div>
    </div>
  );
}
