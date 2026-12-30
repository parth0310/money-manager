import { useState } from 'react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { FormError } from '../../components/FormError';
import { dangerButton } from '../../components/styles';
import { useToast } from '../../components/Toast';
import { useBook } from '../../data/context';
import { useAction } from '../../data/useAction';

export function Disconnect() {
  const { disconnectSplitwise } = useBook();
  const { run, isBlocked, problem } = useAction();
  const showToast = useToast();
  const [isOpen, setIsOpen] = useState(false);
  const [deleteEntries, setDeleteEntries] = useState(false);

  async function disconnect() {
    setIsOpen(false);
    if (await run(() => disconnectSplitwise(deleteEntries))) {
      showToast('Splitwise disconnected');
    }
  }

  return (
    <section
      aria-labelledby="disconnect"
      className="space-y-3 border-t border-line pt-5"
    >
      <h2 id="disconnect" className="px-1 font-semibold">
        Disconnect
      </h2>
      <label className="flex min-h-11 items-center gap-3 px-1">
        <input
          type="checkbox"
          checked={deleteEntries}
          className="size-6 shrink-0 accent-brand"
          onChange={(event) => {
            setDeleteEntries(event.target.checked);
          }}
        />
        Also delete everything that was imported
      </label>
      <FormError message={problem} />
      <button
        type="button"
        disabled={isBlocked}
        className={`${dangerButton} w-full`}
        onClick={() => {
          setIsOpen(true);
        }}
      >
        Disconnect Splitwise
      </button>
      <ConfirmDialog
        open={isOpen}
        title="Disconnect Splitwise?"
        text={
          deleteEntries
            ? 'All entries that came from Splitwise are deleted here. Nothing changes in Splitwise. This cannot be undone.'
            : 'Nothing new is imported. Entries you approved stay.'
        }
        confirmLabel="Disconnect"
        onClose={() => {
          setIsOpen(false);
        }}
        onConfirm={() => {
          void disconnect();
        }}
      />
    </section>
  );
}
