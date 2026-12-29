import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import type { UseFormRegisterReturn } from 'react-hook-form';
import { Field } from './Field';
import { inputClass } from './styles';

interface PasswordFieldProps {
  label: string;
  hint?: string;
  error?: string;
  autoComplete: 'current-password' | 'new-password';
  registration: UseFormRegisterReturn;
}

/** A password input with a button that shows what was typed. */
export function PasswordField(props: PasswordFieldProps) {
  const { label, hint, error, autoComplete, registration } = props;
  const [isVisible, setIsVisible] = useState(false);
  const Icon = isVisible ? EyeOff : Eye;
  return (
    <Field label={label} hint={hint} error={error}>
      {(field) => (
        <div className="relative">
          <input
            {...field}
            {...registration}
            type={isVisible ? 'text' : 'password'}
            autoComplete={autoComplete}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className={`${inputClass} pr-12`}
          />
          <button
            type="button"
            aria-label={`${isVisible ? 'Hide' : 'Show'} ${label.toLowerCase()}`}
            className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-xl text-ink-muted hover:text-ink"
            onClick={() => {
              setIsVisible(!isVisible);
            }}
          >
            <Icon aria-hidden size={20} />
          </button>
        </div>
      )}
    </Field>
  );
}
