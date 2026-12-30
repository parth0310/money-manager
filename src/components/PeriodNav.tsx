import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PeriodNavProps {
  title: string;
  /** Shown after the title in a lighter style. */
  year?: number;
  /** The exact dates, when the title alone does not tell them. */
  detail?: string;
  unit: 'day' | 'week' | 'month' | 'year' | 'range';
  onStep: (direction: -1 | 1) => void;
}

const buttonClass =
  'grid size-11 place-items-center rounded-full text-brand hover:bg-brand-soft';

export function PeriodNav({
  title,
  year,
  detail,
  unit,
  onStep,
}: PeriodNavProps) {
  return (
    <div className="flex min-w-0 flex-1 items-center justify-between lg:justify-start lg:gap-2">
      <button
        type="button"
        aria-label={`Previous ${unit}`}
        className={buttonClass}
        onClick={() => {
          onStep(-1);
        }}
      >
        <ChevronLeft aria-hidden />
      </button>
      <h2
        aria-live="polite"
        className="text-center text-lg font-bold tracking-tight min-[360px]:text-xl lg:min-w-60 lg:text-center lg:text-2xl"
      >
        {title}
        {year !== undefined && (
          <span className="font-normal text-ink-muted"> {year}</span>
        )}
        {detail && (
          <span className="block text-sm font-normal tracking-normal text-ink-muted">
            {detail}
          </span>
        )}
      </h2>
      <button
        type="button"
        aria-label={`Next ${unit}`}
        className={buttonClass}
        onClick={() => {
          onStep(1);
        }}
      >
        <ChevronRight aria-hidden />
      </button>
    </div>
  );
}
