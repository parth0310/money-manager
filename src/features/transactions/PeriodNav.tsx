import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PeriodNavProps {
  title: string;
  /** Shown after the title in a lighter style. */
  year?: number;
  unit: 'day' | 'month' | 'year';
  onStep: (direction: -1 | 1) => void;
}

const buttonClass =
  'grid size-11 place-items-center rounded-full text-brand hover:bg-brand-soft';

export function PeriodNav({ title, year, unit, onStep }: PeriodNavProps) {
  return (
    <div className="flex items-center justify-between lg:justify-start lg:gap-2">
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
        className="text-xl font-bold tracking-tight lg:min-w-60 lg:text-center lg:text-2xl"
      >
        {title}
        {year !== undefined && (
          <span className="font-normal text-ink-muted"> {year}</span>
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
