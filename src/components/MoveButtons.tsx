import { ArrowDown, ArrowUp } from 'lucide-react';

interface MoveButtonsProps {
  name: string;
  isFirst: boolean;
  isLast: boolean;
  isBlocked: boolean;
  onMove: (direction: -1 | 1) => void;
}

const buttonClass =
  'grid size-11 place-items-center rounded-full text-brand hover:bg-brand-soft aria-disabled:cursor-default aria-disabled:text-ink-muted aria-disabled:opacity-40';

export function MoveButtons(props: MoveButtonsProps) {
  const { name, isFirst, isLast, isBlocked, onMove } = props;
  return (
    <span className="flex">
      <button
        type="button"
        aria-label={`Move ${name} up`}
        aria-disabled={isFirst || isBlocked}
        className={buttonClass}
        onClick={() => {
          onMove(-1);
        }}
      >
        <ArrowUp aria-hidden size={20} />
      </button>
      <button
        type="button"
        aria-label={`Move ${name} down`}
        aria-disabled={isLast || isBlocked}
        className={buttonClass}
        onClick={() => {
          onMove(1);
        }}
      >
        <ArrowDown aria-hidden size={20} />
      </button>
    </span>
  );
}
