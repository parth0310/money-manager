import { PageHeader } from '../components/PageHeader';
import { primaryButton, secondaryButton } from '../components/styles';
import { Summary } from '../components/Summary';
import { useToast } from '../components/Toast';
import { useDemo } from '../demo/store';
import { addDays, formatMediumDate } from '../lib/dates';

export function BackupPage() {
  const { today } = useDemo();
  const showToast = useToast();
  const showPreviewNote = () => {
    showToast('Preview only: backups arrive in Phase 4');
  };

  return (
    <div className="mx-auto max-w-xl space-y-8">
      <PageHeader title="Backup and restore" backTo="/more" />
      <section className="space-y-4" aria-label="Backup">
        <Summary
          label="Last backup"
          value={formatMediumDate(addDays(today, -12))}
        />
        <p className="px-1 text-ink-muted">
          A backup is one file with all your data. After 30 days without one,
          the app reminds you.
        </p>
        <button
          type="button"
          className={`${primaryButton} w-full`}
          onClick={showPreviewNote}
        >
          Create backup
        </button>
      </section>
      <section className="space-y-4" aria-labelledby="restore">
        <h2 id="restore" className="px-1 text-lg font-semibold">
          Restore
        </h2>
        <p className="px-1 text-ink-muted">
          Choose a backup file. You see what it contains before anything
          changes.
        </p>
        <button
          type="button"
          className={`${secondaryButton} w-full`}
          onClick={showPreviewNote}
        >
          Choose backup file
        </button>
      </section>
    </div>
  );
}
