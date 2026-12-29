export const VIEWS = ['Daily', 'Monthly', 'Yearly', 'Calendar'] as const;
export type View = (typeof VIEWS)[number];

interface ViewSwitchProps {
  value: View;
  onChange: (view: View) => void;
}

export function ViewSwitch({ value, onChange }: ViewSwitchProps) {
  return (
    <div
      role="group"
      aria-label="View"
      className="grid grid-cols-4 rounded-xl bg-track p-1 lg:w-96"
    >
      {VIEWS.map((view) => (
        <button
          key={view}
          type="button"
          aria-pressed={view === value}
          onClick={() => {
            onChange(view);
          }}
          className="min-h-11 rounded-lg text-sm font-medium text-ink-muted hover:text-ink aria-pressed:bg-thumb aria-pressed:font-semibold aria-pressed:text-ink aria-pressed:shadow-sm"
        >
          {view}
        </button>
      ))}
    </div>
  );
}
