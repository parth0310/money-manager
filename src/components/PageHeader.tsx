import { ChevronLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { useGoBack } from './useGoBack';

interface PageHeaderProps {
  title: string;
  /** Shows a back button that falls back to this page. */
  backTo?: string;
  action?: ReactNode;
}

export function PageHeader({ title, backTo, action }: PageHeaderProps) {
  return (
    <div className="flex min-h-11 items-center gap-1 py-2">
      {backTo !== undefined && <BackButton fallback={backTo} />}
      <h1 className="min-w-0 flex-1 text-2xl font-bold tracking-tight break-words">
        {title}
      </h1>
      {action}
    </div>
  );
}

function BackButton({ fallback }: { fallback: string }) {
  const goBack = useGoBack(fallback);
  return (
    <button
      type="button"
      aria-label="Back"
      onClick={goBack}
      className="-ml-2.5 grid size-11 shrink-0 place-items-center rounded-full text-brand hover:bg-brand-soft"
    >
      <ChevronLeft aria-hidden />
    </button>
  );
}
