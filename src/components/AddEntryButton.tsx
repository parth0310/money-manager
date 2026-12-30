import { Plus } from 'lucide-react';
import { Link } from 'react-router';
import { useIsReadOnly } from '../lib/online';

/** The floating button on phones. The sidebar has its own on desktop. */
export function AddEntryButton({ query = '' }: { query?: string }) {
  if (useIsReadOnly()) return null;
  return (
    <Link
      to={`/entry/new${query}`}
      aria-label="Add entry"
      className="fixed right-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-20 grid size-14 place-items-center rounded-full bg-brand text-on-brand shadow-lg hover:bg-brand-strong lg:hidden"
    >
      <Plus aria-hidden size={28} />
    </Link>
  );
}
