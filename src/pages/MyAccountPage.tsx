import { useState, type ReactNode } from 'react';
import { FormError } from '../components/FormError';
import { PageHeader } from '../components/PageHeader';
import { secondaryButton } from '../components/styles';
import { DeleteAccountForm } from '../features/account/DeleteAccountForm';
import { NameForm } from '../features/account/NameForm';
import { PasswordForm } from '../features/account/PasswordForm';
import { useAuth } from '../features/auth/context';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section
      aria-label={title}
      className="space-y-3 border-t border-line pt-5 first-of-type:border-0 first-of-type:pt-0"
    >
      <h2 className="font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export function MyAccountPage() {
  const { user, signOut } = useAuth();
  const [problem, setProblem] = useState('');

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <PageHeader title="My account" backTo="/more" />
      <Section title="Profile">
        <p className="break-words text-ink-muted">Signed in as {user.email}</p>
        <NameForm />
      </Section>
      <Section title="Password">
        <PasswordForm />
      </Section>
      <Section title="Sign out">
        <button
          type="button"
          className={`${secondaryButton} w-full`}
          onClick={() => {
            void signOut('local');
          }}
        >
          Sign out on this device
        </button>
        <button
          type="button"
          className={`${secondaryButton} w-full`}
          onClick={() => {
            void signOut('global').then((failed) => {
              setProblem(failed?.message ?? '');
            });
          }}
        >
          Sign out on all devices
        </button>
        <p className="text-sm text-ink-muted">
          Other devices can take up to an hour to notice.
        </p>
        <FormError message={problem} />
      </Section>
      <Section title="Delete account">
        <DeleteAccountForm />
      </Section>
    </div>
  );
}
