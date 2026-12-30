import { useState } from 'react';
import { FileCard } from '../../components/FileCard';
import { FormError } from '../../components/FormError';
import { primaryButton, secondaryButton } from '../../components/styles';
import { useBook } from '../../data/context';
import { useAction } from '../../data/useAction';
import { createBackup } from '../../lib/backup';
import { todayInBerlin } from '../../lib/dates';

/** Makes a backup file from what the server has at this moment. */
export function CreateBackup(props: {
  label: string;
  isSecondary?: boolean;
  fileName?: string;
}) {
  const { label, isSecondary = false, fileName = 'pfennig-backup' } = props;
  const { fetchForBackup, rememberBackup } = useBook();
  const { run, runQuietly, isBusy, isBlocked, problem } = useAction();
  const [backup, setBackup] = useState<{ file: File; madeAt: string }>();

  if (backup) {
    return (
      <FileCard
        file={backup.file}
        onSaved={() => {
          runQuietly(() => rememberBackup(backup.madeAt));
        }}
      />
    );
  }

  const create = () =>
    run(async () => {
      const rows = await fetchForBackup();
      const now = new Date();
      const madeAt = now.toISOString();
      const file = new File(
        [createBackup(rows, madeAt)],
        `${fileName}-${todayInBerlin(now)}.json`,
        { type: 'application/json' },
      );
      setBackup({ file, madeAt });
    });

  return (
    <div className="space-y-3">
      <FormError message={problem} />
      <button
        type="button"
        disabled={isBlocked}
        className={`${isSecondary ? secondaryButton : primaryButton} w-full`}
        onClick={() => {
          void create();
        }}
      >
        {isBusy ? 'Creating…' : label}
      </button>
    </div>
  );
}
