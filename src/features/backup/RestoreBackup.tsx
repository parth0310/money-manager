import { useState } from 'react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { FormError } from '../../components/FormError';
import { cardClass, primaryButton } from '../../components/styles';
import { useToast } from '../../components/Toast';
import { useBook } from '../../data/context';
import { useAction } from '../../data/useAction';
import { readBackupFile, type Backup } from '../../lib/backup';
import { formatMoment, formatRange } from '../../lib/dates';
import { useAuth } from '../auth/context';
import { CreateBackup } from './CreateBackup';

const CANNOT_RESTORE =
  'This backup could not be restored. Nothing was changed.';

const MESSAGES = {
  '22023': CANNOT_RESTORE,
  '22P02': CANNOT_RESTORE,
  '23502': CANNOT_RESTORE,
  '23503': CANNOT_RESTORE,
  '23514': CANNOT_RESTORE,
  '23505':
    'This backup belongs to another user, so it cannot be restored here. Nothing was changed.',
};

export function RestoreBackup() {
  const [backup, setBackup] = useState<Backup>();
  const [problem, setProblem] = useState('');
  const { isReadOnly } = useBook();

  async function choose(file: File | undefined) {
    if (!file) return;
    setBackup(undefined);
    setProblem('');
    try {
      const result = await readBackupFile(file);
      if (result.problem === undefined) setBackup(result.backup);
      else setProblem(result.problem);
    } catch {
      setProblem('This file could not be read. Choose it again.');
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <label
          htmlFor="backup-file"
          className="block px-1 pb-1.5 text-sm font-medium"
        >
          Backup file
        </label>
        <input
          id="backup-file"
          type="file"
          accept=".json,application/json"
          disabled={isReadOnly}
          className="block min-h-12 w-full min-w-0 rounded-xl border border-control bg-card p-1.5 text-ink file:mr-3 file:min-h-9 file:rounded-lg file:border-0 file:bg-brand-soft file:px-4 file:font-semibold file:text-brand disabled:opacity-60"
          onChange={(event) => {
            const input = event.target;
            void choose(input.files?.[0]);
          }}
        />
      </div>
      <FormError message={problem} />
      {backup && (
        <Preview
          key={backup.created_at}
          backup={backup}
          onDone={() => {
            setBackup(undefined);
          }}
        />
      )}
    </div>
  );
}

function Preview(props: { backup: Backup; onDone: () => void }) {
  const { backup, onDone } = props;
  const book = useBook();
  const { entries, restoreBackup } = book;
  const { setDisplayName } = useAuth();
  const { run, isBusy, isBlocked, problem } = useAction();
  const showToast = useToast();
  const [isConfirming, setIsConfirming] = useState(false);

  const dates = backup.transactions.map(({ date }) => date).sort();
  const [first, last] = [dates[0], dates.at(-1)];
  const rows = [
    ['Entries', backup.transactions.length, entries.length],
    ['Accounts', backup.accounts.length, book.accounts.length],
    ['Categories', backup.categories.length, book.categories.length],
    ['Repeating entries', backup.recurring_rules.length, book.rules.length],
    ['Bookmarks', backup.bookmarks.length, book.bookmarks.length],
    ...(book.splitwise
      ? [
          [
            'Splitwise expenses',
            backup.splitwise_imports.length,
            book.imports.length,
          ] as const,
        ]
      : []),
  ] as const;

  async function restore() {
    setIsConfirming(false);
    if (!(await run(() => restoreBackup(backup), MESSAGES))) return;
    setDisplayName(backup.settings.display_name);
    showToast('Backup restored');
    onDone();
  }

  return (
    <section aria-labelledby="preview" className="space-y-4">
      <div className="px-1">
        <h3 id="preview" className="font-semibold">
          Backup from {formatMoment(backup.created_at)}
        </h3>
        <p className="text-ink-muted">
          {first && last
            ? `Name: ${backup.settings.display_name}. Entries from ${formatRange(first, last)}.`
            : `Name: ${backup.settings.display_name}. It has no entries.`}
        </p>
      </div>
      <div className={cardClass}>
        <table className="w-full tabular-nums">
          <thead>
            <tr className="border-b border-line text-sm text-ink-muted">
              <td className="px-4 py-2" />
              <th scope="col" className="px-4 py-2 text-right font-medium">
                In the backup
              </th>
              <th scope="col" className="px-4 py-2 text-right font-medium">
                Now
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, inBackup, now]) => (
              <tr key={label}>
                <th scope="row" className="px-4 py-2 text-left font-medium">
                  {label}
                </th>
                <td className="px-4 py-2 text-right font-semibold">
                  {inBackup}
                </td>
                <td className="px-4 py-2 text-right">{now}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="px-1">
        Restoring replaces everything you have now, including your settings.
        Anything added since this backup is removed. Save a backup of your
        current data first, in case you want to go back.
      </p>
      <CreateBackup
        isSecondary
        label="Save current data first"
        fileName="pfennig-before-restore"
      />
      <FormError message={problem} />
      <button
        type="button"
        disabled={isBlocked}
        className={`${primaryButton} w-full`}
        onClick={() => {
          setIsConfirming(true);
        }}
      >
        {isBusy ? 'Restoring…' : problem ? 'Retry' : 'Restore this backup'}
      </button>
      <ConfirmDialog
        open={isConfirming}
        title="Replace everything?"
        text={`Your ${entries.length} current entries are replaced by ${backup.transactions.length} from the backup. This cannot be undone.`}
        confirmLabel="Replace"
        onClose={() => {
          setIsConfirming(false);
        }}
        onConfirm={() => {
          void restore();
        }}
      />
    </section>
  );
}
