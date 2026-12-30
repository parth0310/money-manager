import { Bookmark, BookmarkCheck, CalendarSync, Copy } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { secondaryButton } from '../../components/styles';
import { useToast } from '../../components/Toast';
import { useBook } from '../../data/context';
import { useAction } from '../../data/useAction';
import type { Entry, Template } from '../../lib/entries';

const isSame = (a: Template, b: Template) =>
  a.type === b.type &&
  a.amountCents === b.amountCents &&
  a.title === b.title &&
  a.note === b.note &&
  a.accountId === b.accountId &&
  (a.type === 'transfer'
    ? b.type === 'transfer' && a.toAccountId === b.toAccountId
    : b.type !== 'transfer' && a.categoryId === b.categoryId);

const buttonClass = `${secondaryButton} w-full px-3`;

/** Ways to reuse a saved entry. */
export function UseAgain({ entry }: { entry: Entry }) {
  const { bookmarks, saveBookmark } = useBook();
  const { runQuietly, isBlocked } = useAction();
  const showToast = useToast();
  // Stays the same when saving is repeated, so there is never a duplicate.
  const [id] = useState(() => crypto.randomUUID());
  const isBookmarked = bookmarks.some((item) => isSame(item, entry));

  function bookmark() {
    runQuietly(async () => {
      await saveBookmark({ ...entry, id });
      showToast('Bookmark added');
    });
  }

  return (
    <section
      aria-labelledby="use-again"
      className="mt-6 border-t border-line pt-5"
    >
      <h2 id="use-again" className="pb-3 font-semibold">
        Use this entry again
      </h2>
      <div className="grid gap-2 sm:grid-cols-3">
        <Link
          replace
          to={`/entry/new?copy=${entry.id}`}
          className={buttonClass}
        >
          <Copy aria-hidden size={18} />
          Duplicate
        </Link>
        <button
          type="button"
          disabled={isBlocked || isBookmarked}
          className={buttonClass}
          onClick={bookmark}
        >
          {isBookmarked ? (
            <BookmarkCheck aria-hidden size={18} />
          ) : (
            <Bookmark aria-hidden size={18} />
          )}
          {isBookmarked ? 'Bookmarked' : 'Bookmark'}
        </button>
        <Link
          replace
          to={`/more/repeating/new?entry=${entry.id}`}
          className={buttonClass}
        >
          <CalendarSync aria-hidden size={18} />
          Repeat
        </Link>
      </div>
    </section>
  );
}
