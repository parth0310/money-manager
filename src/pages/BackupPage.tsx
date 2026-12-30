import { PageHeader } from '../components/PageHeader';
import { useBook } from '../data/context';
import { CreateBackup } from '../features/backup/CreateBackup';
import { RestoreBackup } from '../features/backup/RestoreBackup';
import { formatMoment } from '../lib/dates';

export function BackupPage() {
  const { lastBackupAt } = useBook();
  return (
    <div className="mx-auto max-w-xl space-y-8">
      <PageHeader title="Backup and restore" backTo="/more" />
      <section className="space-y-4" aria-label="Backup">
        <p className="px-1 text-ink-muted">
          A backup is one file with all your data. After 30 days without one,
          the app reminds you.
        </p>
        <p className="px-1 font-medium">
          {lastBackupAt
            ? `Last backup: ${formatMoment(lastBackupAt)}`
            : 'No backup yet'}
        </p>
        <CreateBackup label="Create backup" />
      </section>
      <section className="space-y-4" aria-labelledby="restore">
        <h2 id="restore" className="px-1 text-lg font-semibold">
          Restore
        </h2>
        <p className="px-1 text-ink-muted">
          Choose a backup file. You see what it contains before anything
          changes.
        </p>
        <RestoreBackup />
      </section>
    </div>
  );
}
