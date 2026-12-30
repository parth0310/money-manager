import { Bookmark as BookmarkIcon } from 'lucide-react';
import { useBook } from '../../data/context';
import { formatEuro } from '../../lib/money';
import type { Bookmark } from '../../lib/recurring';
import { useTemplateText } from './useTemplateText';

/** Fills the form with one tap. */
export function BookmarkPicker(props: { onPick: (item: Bookmark) => void }) {
  const { bookmarks } = useBook();
  const describe = useTemplateText();
  if (bookmarks.length === 0) return null;
  return (
    <section aria-label="Bookmarks" className="pb-4">
      <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1">
        {bookmarks.map((item) => (
          <li key={item.id} className="shrink-0">
            <button
              type="button"
              className="flex min-h-11 max-w-60 items-center gap-2 rounded-full border border-line bg-card px-4 text-sm hover:bg-brand-soft"
              onClick={() => {
                props.onPick(item);
              }}
            >
              <BookmarkIcon
                aria-hidden
                size={16}
                className="shrink-0 text-brand"
              />
              <span className="truncate font-medium">
                {describe(item).name}{' '}
              </span>
              <span className="whitespace-nowrap text-ink-muted tabular-nums">
                {formatEuro(item.amountCents)}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
