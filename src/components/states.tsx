import type { ReactNode } from 'react';
import { secondaryButton } from './styles';

interface EmptyStateProps {
  title: string;
  children?: ReactNode;
}

export function EmptyState({ title, children }: EmptyStateProps) {
  return (
    <div className="rounded-2xl border border-dashed border-control px-6 py-14 text-center">
      <p className="font-semibold">{title}</p>
      {children && <p className="mt-1 text-ink-muted">{children}</p>}
    </div>
  );
}

export function LoadingState() {
  return (
    <div role="status" className="space-y-4 py-2">
      <span className="sr-only">Loading</span>
      <div className="h-36 animate-pulse rounded-2xl bg-track" />
      <div className="h-16 animate-pulse rounded-2xl bg-track" />
      <div className="h-16 animate-pulse rounded-2xl bg-track" />
    </div>
  );
}

interface ErrorStateProps {
  title?: string;
  text?: string;
  onRetry: () => void;
}

export function ErrorState({
  title = 'Your entries could not be loaded',
  text = 'Check your internet connection, then try again. Nothing was lost.',
  onRetry,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="rounded-2xl border border-expense px-6 py-10 text-center"
    >
      <p className="font-semibold">{title}</p>
      <p className="mt-1 mb-4 text-ink-muted">{text}</p>
      <button type="button" className={secondaryButton} onClick={onRetry}>
        Try again
      </button>
    </div>
  );
}
