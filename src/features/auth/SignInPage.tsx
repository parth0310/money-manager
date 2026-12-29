import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Field } from '../../components/Field';
import { FormError } from '../../components/FormError';
import { PasswordField } from '../../components/PasswordField';
import { inputClass, primaryButton } from '../../components/styles';
import { describeSignInProblem } from '../../lib/problems';
import { supabase } from '../../lib/supabase';
import { AuthLayout } from './AuthLayout';

const signInSchema = z.object({
  email: z.string().trim().pipe(z.email('Enter your email address')),
  password: z.string().min(1, 'Enter your password'),
});

export function SignInPage({ notice }: { notice: string }) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: '', password: '' },
  });

  const signIn = handleSubmit(async (values) => {
    const { error } = await supabase.auth.signInWithPassword(values);
    if (error) setError('root', { message: describeSignInProblem(error) });
  });

  return (
    <AuthLayout title="Sign in">
      <form
        noValidate
        className="space-y-5"
        onSubmit={(event) => {
          void signIn(event);
        }}
      >
        <div role="status">
          {notice && (
            <p className="rounded-xl bg-brand-soft px-3 py-2.5">{notice}</p>
          )}
        </div>
        <Field label="Email" error={errors.email?.message}>
          {(field) => (
            <input
              {...field}
              {...register('email')}
              type="email"
              autoComplete="username"
              autoCapitalize="none"
              className={inputClass}
            />
          )}
        </Field>
        <PasswordField
          label="Password"
          autoComplete="current-password"
          error={errors.password?.message}
          registration={register('password')}
        />
        <FormError message={errors.root?.message} />
        <button
          type="submit"
          disabled={isSubmitting}
          className={`${primaryButton} w-full`}
        >
          {isSubmitting ? 'Signing in…' : 'Sign in'}
        </button>
        <p className="text-sm text-ink-muted">
          Accounts are by invitation only. If you cannot sign in, ask the person
          who invited you.
        </p>
      </form>
    </AuthLayout>
  );
}
