import { ChevronRight, DatabaseBackup } from 'lucide-react';
import { Link } from 'react-router';
import { useBook } from '../../data/context';
import { isBackupDue } from '../../lib/backup';

/** Appears after 30 days without a backup, once there is something to save. */
export function BackupReminder() {
  const { entries, lastBackupAt, startedAt, isReadOnly } = useBook();
  const isDue =
    !isReadOnly &&
    entries.length > 0 &&
    isBackupDue({ lastBackupAt, startedAt }, new Date());
  if (!isDue) return null;

  return (
    <Link
      to="/more/backup"
      className="mb-3 flex min-h-12 items-center gap-3 rounded-xl border border-line bg-card px-3 py-2 text-sm hover:bg-brand-soft"
    >
      <DatabaseBackup aria-hidden className="shrink-0 text-brand" size={20} />
      <span className="min-w-0 flex-1">
        <span className="font-medium">Time for a backup. </span>
        {lastBackupAt
          ? 'Your last one is more than 30 days old.'
          : 'You have not made one yet.'}
      </span>
      <ChevronRight aria-hidden className="text-ink-muted" size={20} />
    </Link>
  );
}
