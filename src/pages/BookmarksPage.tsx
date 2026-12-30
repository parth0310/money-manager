import { Trash2 } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { EmptyState } from '../components/states';
import { cardClass } from '../components/styles';
import { useToast } from '../components/Toast';
import { useBook } from '../data/context';
import { useAction } from '../data/useAction';
import { TemplateRow } from '../features/entries/TemplateRow';
import { useTemplateText } from '../features/entries/useTemplateText';
import type { Bookmark } from '../lib/recurring';

export function BookmarksPage() {
  const { bookmarks, saveBookmark, deleteBookmark } = useBook();
  const { runQuietly, isBlocked } = useAction();
  const showToast = useToast();
  const describe = useTemplateText();

  function remove(bookmark: Bookmark) {
    runQuietly(async () => {
      await deleteBookmark(bookmark.id);
      showToast('Bookmark removed', () => {
        runQuietly(() => saveBookmark(bookmark));
      });
    });
  }

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <PageHeader title="Bookmarks" backTo="/more" />
      <p className="px-1 text-ink-muted">
        They appear at the top when you add an entry. To add one, open an entry
        and choose Bookmark.
      </p>
      {bookmarks.length === 0 ? (
        <EmptyState title="No bookmarks yet" />
      ) : (
        <ul className={cardClass}>
          {bookmarks.map((item) => (
            <li key={item.id} className="flex items-center gap-3 py-2.5 pl-3">
              <TemplateRow item={item} detail={undefined} />
              <button
                type="button"
                disabled={isBlocked}
                aria-label={`Remove bookmark ${describe(item).name}`}
                className="grid size-11 shrink-0 place-items-center rounded-full text-ink-muted hover:bg-brand-soft disabled:opacity-40"
                onClick={() => {
                  remove(item);
                }}
              >
                <Trash2 aria-hidden size={20} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
