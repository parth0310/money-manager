import { Download, FileCheck2, Share } from 'lucide-react';
import { useState } from 'react';
import {
  canShareFile,
  downloadFile,
  formatFileSize,
  shareFile,
} from '../lib/shareFile';
import { FormError } from './FormError';
import { primaryButton, secondaryButton } from './styles';

/**
 * A finished file with the ways to save it. Sharing needs its own tap,
 * because an iPhone opens the share menu only directly after one.
 */
export function FileCard(props: { file: File; onSaved?: () => void }) {
  const { file, onSaved } = props;
  const [problem, setProblem] = useState('');
  const canShare = canShareFile(file);

  async function share() {
    setProblem('');
    try {
      if (await shareFile(file)) onSaved?.();
    } catch {
      setProblem('Sharing did not work. Download the file instead.');
    }
  }

  return (
    <section
      aria-label="Your file"
      className="space-y-4 rounded-2xl border border-line bg-card p-4"
    >
      <div role="status" className="flex items-center gap-3">
        <FileCheck2 aria-hidden className="shrink-0 text-brand" />
        <p className="min-w-0">
          <span className="sr-only">The file is ready: </span>
          <span className="block font-medium break-words">{file.name}</span>
          <span className="block text-sm text-ink-muted">
            {formatFileSize(file.size)}
          </span>
        </p>
      </div>
      <FormError message={problem} />
      <div className="grid gap-2 sm:grid-cols-2">
        {canShare && (
          <button
            type="button"
            className={primaryButton}
            onClick={() => {
              void share();
            }}
          >
            <Share aria-hidden size={20} />
            Share
          </button>
        )}
        <button
          type="button"
          className={
            canShare ? secondaryButton : `${primaryButton} sm:col-span-2`
          }
          onClick={() => {
            downloadFile(file);
            onSaved?.();
          }}
        >
          <Download aria-hidden size={20} />
          Download
        </button>
      </div>
      <p className="text-sm text-ink-muted">
        This file is not encrypted. Keep it somewhere private.
      </p>
    </section>
  );
}
