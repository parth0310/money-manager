import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Field } from '../../components/Field';
import { FormError } from '../../components/FormError';
import { inputClass, secondaryButton } from '../../components/styles';
import { useToast } from '../../components/Toast';
import { describeProblem, SIGN_IN_AGAIN } from '../../lib/problems';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../auth/context';
import { nameField } from '../auth/fields';

const schema = z.object({ name: nameField });

export function NameForm() {
  const { user, displayName, setDisplayName, signOut } = useAuth();
  const showToast = useToast();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: displayName },
  });

  const save = handleSubmit(async ({ name }) => {
    const { error, status } = await supabase
      .from('settings')
      .update({ display_name: name })
      .eq('user_id', user.id);
    if (!error) {
      setDisplayName(name);
      showToast('Name saved');
      return;
    }
    const problem = describeProblem({
      code: error.code,
      message: error.message,
      status,
    });
    if (problem.signInAgain) await signOut('local', SIGN_IN_AGAIN);
    else setError('root', { message: problem.message });
  });

  return (
    <form
      noValidate
      className="space-y-3"
      onSubmit={(event) => {
        void save(event);
      }}
    >
      <Field label="Name" error={errors.name?.message}>
        {(field) => (
          <input
            {...field}
            {...register('name')}
            autoComplete="given-name"
            className={inputClass}
          />
        )}
      </Field>
      <FormError message={errors.root?.message} />
      <button
        type="submit"
        disabled={isSubmitting}
        className={`${secondaryButton} w-full`}
      >
        Save name
      </button>
    </form>
  );
}
