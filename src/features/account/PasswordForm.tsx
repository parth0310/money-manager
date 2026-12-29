import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { FormError } from '../../components/FormError';
import { PasswordField } from '../../components/PasswordField';
import { secondaryButton } from '../../components/styles';
import { useToast } from '../../components/Toast';
import { describeProblem } from '../../lib/problems';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../auth/context';
import { newPasswordField, NOT_REPEATED } from '../auth/fields';
import { confirmPassword } from './confirmPassword';

const schema = z
  .object({
    current: z.string().min(1, 'Enter your current password'),
    password: newPasswordField,
    repeated: z.string(),
  })
  .refine((values) => values.password === values.repeated, {
    path: ['repeated'],
    error: NOT_REPEATED,
  });

export function PasswordForm() {
  const { user } = useAuth();
  const email = user.email ?? '';
  const showToast = useToast();
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { current: '', password: '', repeated: '' },
  });

  const save = handleSubmit(async ({ current, password }) => {
    const refused = await confirmPassword(email, current);
    if (refused) {
      setError('root', { message: refused });
      return;
    }
    const { error } = await supabase.auth.updateUser({
      password,
      current_password: current,
    });
    if (error) {
      setError('root', { message: describeProblem(error).message });
      return;
    }
    reset();
    showToast('Password changed. Other devices are signed out.');
  });

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(event) => {
        void save(event);
      }}
    >
      <input
        type="text"
        autoComplete="username"
        value={email}
        readOnly
        hidden
      />
      <PasswordField
        label="Current password"
        autoComplete="current-password"
        error={errors.current?.message}
        registration={register('current')}
      />
      <PasswordField
        label="New password"
        hint="At least 10 characters"
        autoComplete="new-password"
        error={errors.password?.message}
        registration={register('password')}
      />
      <PasswordField
        label="Repeat new password"
        autoComplete="new-password"
        error={errors.repeated?.message}
        registration={register('repeated')}
      />
      <FormError message={errors.root?.message} />
      <button
        type="submit"
        disabled={isSubmitting}
        className={`${secondaryButton} w-full`}
      >
        {isSubmitting ? 'Saving…' : 'Change password'}
      </button>
    </form>
  );
}
