interface SegmentedControlProps<T extends string> {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
  className?: string;
}

export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  disabled = false,
  className = '',
}: SegmentedControlProps<T>) {
  return (
    <div
      role="group"
      aria-label={label}
      className={`grid auto-cols-fr grid-flow-col rounded-xl bg-track p-1 ${className}`}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          disabled={disabled}
          aria-pressed={option.value === value}
          onClick={() => {
            onChange(option.value);
          }}
          className="min-h-11 rounded-lg text-sm font-medium text-ink-muted hover:text-ink aria-pressed:bg-thumb aria-pressed:font-semibold aria-pressed:text-ink aria-pressed:shadow-sm disabled:cursor-default disabled:opacity-60"
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
