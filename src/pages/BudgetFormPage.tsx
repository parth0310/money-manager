import { useState } from 'react';
import { useParams } from 'react-router';
import { Field } from '../components/Field';
import { FormError } from '../components/FormError';
import { PageHeader } from '../components/PageHeader';
import { EmptyState } from '../components/states';
import { dangerButton, inputClass, primaryButton } from '../components/styles';
import { useToast } from '../components/Toast';
import { useGoBack } from '../components/useGoBack';
import { useBook } from '../data/context';
import { submitLabel, useAction } from '../data/useAction';
import { useStatsPeriod } from '../features/stats/useStatsPeriod';
import { budgetMonth, limitFor } from '../lib/budgets';
import { formatMonthName } from '../lib/dates';
import { formatEuro, parseEuro, toAmountInput } from '../lib/money';

export function BudgetFormPage() {
  const { categoryId = '' } = useParams();
  const { budgets, categories, saveBudget } = useBook();
  const { month, query } = useStatsPeriod();
  const { run, isBusy, isBlocked, problem } = useAction();
  const showToast = useToast();
  const backTo = `/stats${query}`;
  const goBack = useGoBack(backTo);
  const saved = limitFor(budgets, categoryId, month);
  const [amount, setAmount] = useState(() =>
    saved === null ? '' : toAmountInput(saved),
  );
  const [error, setError] = useState('');
  const category = categories.find(({ id }) => id === categoryId);
  const cents = parseEuro(amount);

  if (category?.kind !== 'expense') {
    return (
      <div className="mx-auto max-w-xl">
        <PageHeader title="Budget" backTo={backTo} />
        <EmptyState title="This category no longer exists" />
      </div>
    );
  }

  async function save(limitCents: number | null) {
    const budget = { categoryId, month: budgetMonth(month), limitCents };
    if (!(await run(() => saveBudget(budget)))) return;
    showToast(limitCents === null ? 'Limit removed' : 'Limit saved');
    goBack();
  }

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title={`Budget: ${category.name}`} backTo={backTo} />
      <form
        noValidate
        className="space-y-5 pt-1"
        onSubmit={(event) => {
          event.preventDefault();
          if (!cents) {
            setError('Enter an amount of more than 0, for example 250,00');
            return;
          }
          void save(cents);
        }}
      >
        <Field
          label="Monthly limit in euros"
          error={error || undefined}
          hint={cents ? `Saved as ${formatEuro(cents)}` : 'For example 250,00'}
        >
          {(field) => (
            <input
              {...field}
              value={amount}
              onChange={(event) => {
                setAmount(event.target.value);
                setError('');
              }}
              inputMode="decimal"
              autoComplete="off"
              placeholder="0,00"
              className={`${inputClass} py-3 text-3xl font-bold tabular-nums`}
            />
          )}
        </Field>
        <p className="px-1 text-ink-muted">
          Valid from {formatMonthName(month)} {month.year} until you change it.
          Earlier months keep their limit.
        </p>
        <FormError message={problem} />
        <button
          type="submit"
          disabled={isBlocked}
          className={`${primaryButton} w-full`}
        >
          {submitLabel('Save limit', isBusy, problem)}
        </button>
        {saved !== null && (
          <button
            type="button"
            disabled={isBlocked}
            className={`${dangerButton} w-full`}
            onClick={() => {
              void save(null);
            }}
          >
            Remove limit
          </button>
        )}
      </form>
    </div>
  );
}
