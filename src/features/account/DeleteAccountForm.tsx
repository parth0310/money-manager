import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { FormError } from '../../components/FormError';
import { PasswordField } from '../../components/PasswordField';
import { dangerButton } from '../../components/styles';
import { describeProblem } from '../../lib/problems';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../auth/context';
import { confirmPassword } from './confirmPassword';

const schema = z.object({
  confirmation: z.string().min(1, 'Enter your password'),
});

export function DeleteAccountForm() {
  const { user, signOut } = useAuth();
  const [isAsking, setIsAsking] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { confirmation: '' },
  });

  const ask = handleSubmit(() => {
    setIsAsking(true);
  });
  const remove = handleSubmit(async ({ confirmation }) => {
    const refused = await confirmPassword(user.email ?? '', confirmation);
    if (refused) {
      setError('root', { message: refused });
      return;
    }
    const { error } = await supabase.rpc('delete_my_user');
    if (error) {
      setError('root', { message: describeProblem(error).message });
      return;
    }
    await signOut('local', 'Your account and all its data were deleted.');
  });

  return (
    <>
      <form
        noValidate
        className="space-y-4"
        onSubmit={(event) => {
          void ask(event);
        }}
      >
        <p className="text-ink-muted">
          This permanently deletes your sign-in and everything you saved.
        </p>
        <PasswordField
          label="Password to delete account"
          autoComplete="current-password"
          error={errors.confirmation?.message}
          registration={register('confirmation')}
        />
        <FormError message={errors.root?.message} />
        <button
          type="submit"
          disabled={isSubmitting}
          className={`${dangerButton} w-full`}
        >
          {isSubmitting ? 'Checking…' : 'Delete my account'}
        </button>
      </form>
      <ConfirmDialog
        open={isAsking}
        title="Delete your account?"
        text="All your accounts, categories and entries will be deleted. This cannot be undone."
        confirmLabel="Delete all"
        onClose={() => {
          setIsAsking(false);
        }}
        onConfirm={() => {
          setIsAsking(false);
          void remove();
        }}
      />
    </>
  );
}
