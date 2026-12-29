import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Field } from '../../components/Field';
import { FormError } from '../../components/FormError';
import { PasswordField } from '../../components/PasswordField';
import {
  inputClass,
  primaryButton,
  secondaryButton,
} from '../../components/styles';
import { describeProblem, SIGN_IN_AGAIN } from '../../lib/problems';
import { supabase } from '../../lib/supabase';
import { AuthLayout } from './AuthLayout';
import type { Auth } from './context';
import { nameField, newPasswordField, NOT_REPEATED } from './fields';

interface FirstSetupProps {
  email: string;
  needsName: boolean;
  needsPassword: boolean;
  signOut: Auth['signOut'];
  onNamed: (name: string) => void;
}

/**
 * Replaces the temporary password and creates the user's starter data.
 * If the second step fails, trying again continues where it stopped.
 */
export function FirstSetup(props: FirstSetupProps) {
  const { email, needsName, needsPassword, signOut, onNamed } = props;
  const schema = z
    .object({
      name: needsName ? nameField : z.string(),
      password: needsPassword ? newPasswordField : z.string(),
      repeated: z.string(),
    })
    .refine((v) => !needsPassword || v.password === v.repeated, {
      path: ['repeated'],
      error: NOT_REPEATED,
    });
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: '', password: '', repeated: '' },
  });

  const save = handleSubmit(async ({ name, password }) => {
    const { error } = needsPassword
      ? await supabase.auth.updateUser({
          password,
          data: { password_set: true },
        })
      : { error: null };
    const failed =
      error ??
      (needsName
        ? (await supabase.rpc('set_up_user', { display_name: name })).error
        : null);
    if (!failed) {
      if (needsName) onNamed(name);
      return;
    }
    const problem = describeProblem(failed);
    if (problem.signInAgain) await signOut('local', SIGN_IN_AGAIN);
    else setError('root', { message: problem.message });
  });

  return (
    <AuthLayout
      title={needsName ? 'Welcome' : 'Choose a new password'}
      text={
        needsPassword
          ? 'Replace your temporary password with one that only you know.'
          : 'One last step before you start.'
      }
    >
      <form
        noValidate
        className="space-y-5"
        onSubmit={(event) => {
          void save(event);
        }}
      >
        {/* Tells password managers which account the password belongs to. */}
        <input
          type="text"
          autoComplete="username"
          value={email}
          readOnly
          hidden
        />
        {needsName && (
          <Field label="Your name" error={errors.name?.message}>
            {(field) => (
              <input
                {...field}
                {...register('name')}
                autoComplete="given-name"
                className={inputClass}
              />
            )}
          </Field>
        )}
        {needsPassword && (
          <>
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
          </>
        )}
        <FormError message={errors.root?.message} />
        <button
          type="submit"
          disabled={isSubmitting}
          className={`${primaryButton} w-full`}
        >
          {isSubmitting ? 'Saving…' : 'Continue'}
        </button>
        <button
          type="button"
          className={`${secondaryButton} w-full`}
          onClick={() => {
            void signOut('local');
          }}
        >
          Sign out
        </button>
      </form>
    </AuthLayout>
  );
}
