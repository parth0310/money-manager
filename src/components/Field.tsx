import { useId, type ReactNode } from 'react';

interface ControlProps {
  id: string;
  'aria-invalid': boolean;
  'aria-describedby': string | undefined;
}

interface FieldProps {
  label: string;
  hint?: string;
  error?: string;
  children: (control: ControlProps) => ReactNode;
}

/** Connects a label, hint and error message to one form control. */
export function Field({ label, hint, error, children }: FieldProps) {
  const id = useId();
  const message = error ?? hint;
  return (
    <div>
      <label htmlFor={id} className="block pb-1.5 text-sm font-medium">
        {label}
      </label>
      {children({
        id,
        'aria-invalid': Boolean(error),
        'aria-describedby': message ? `${id}-message` : undefined,
      })}
      {message && (
        <p
          id={`${id}-message`}
          className={`pt-1.5 text-sm ${error ? 'font-medium text-expense' : 'text-ink-muted'}`}
        >
          {message}
        </p>
      )}
    </div>
  );
}
