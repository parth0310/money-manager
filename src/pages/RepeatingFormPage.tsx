import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { useParams, useSearchParams } from 'react-router';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Field } from '../components/Field';
import { FormError } from '../components/FormError';
import { PageHeader } from '../components/PageHeader';
import { EmptyState } from '../components/states';
import {
  dangerButton,
  inputClass,
  primaryButton,
  secondaryButton,
  selectClass,
} from '../components/styles';
import { useToast } from '../components/Toast';
import { useGoBack } from '../components/useGoBack';
import { useBook } from '../data/context';
import { submitLabel, useAction } from '../data/useAction';
import { EntryFields } from '../features/entries/EntryFields';
import { newValues } from '../features/entries/entryForm';
import {
  createRuleSchema,
  toRule,
  toRuleValues,
  type RuleFormValues,
} from '../features/repeating/ruleForm';
import { addDays } from '../lib/dates';
import {
  FREQUENCIES,
  FREQUENCY_NAMES,
  occurrenceFrom,
  ruleStatus,
  setPaused,
  type Rule,
} from '../lib/recurring';

export function RepeatingFormPage() {
  const { id } = useParams();
  return <RuleById key={id ?? 'new'} id={id} />;
}

function RuleById({ id }: { id: string | undefined }) {
  const { rules } = useBook();
  // Kept while editing, so a refresh in the background cannot close the form.
  const [rule] = useState(() => rules.find((item) => item.id === id));
  if (id && !rule) {
    return (
      <div className="mx-auto max-w-xl">
        <PageHeader title="Edit repeating entry" backTo="/more/repeating" />
        <EmptyState title="This repeating entry no longer exists" />
      </div>
    );
  }
  return <RuleForm rule={rule} />;
}

function RuleForm({ rule }: { rule?: Rule }) {
  const book = useBook();
  const { today } = book;
  const { run, isBusy, isBlocked, problem } = useAction();
  const showToast = useToast();
  const goBack = useGoBack('/more/repeating');
  const [params] = useSearchParams();
  const [isDeleting, setIsDeleting] = useState(false);
  // Stays the same when saving is repeated, so there is never a duplicate.
  const [id] = useState(() => rule?.id ?? crypto.randomUUID());

  function firstValues(): RuleFormValues {
    if (rule) return toRuleValues(rule, today);
    const entry = book.entries.find((item) => item.id === params.get('entry'));
    return {
      ...newValues(book, entry),
      // The entry itself exists already, so the next one is a month later.
      date: entry
        ? occurrenceFrom(
            entry.date,
            'monthly',
            addDays(entry.date > today ? entry.date : today, 1),
          )
        : today,
      frequency: 'monthly',
      endDate: '',
    };
  }

  const form = useForm<RuleFormValues>({
    resolver: zodResolver(createRuleSchema(today)),
    defaultValues: firstValues(),
  });
  const { errors } = form.formState;

  const save = form.handleSubmit(async (values) => {
    const next = toRule(id, values, rule, today);
    if (!(await run(() => book.saveRule(next)))) return;
    showToast(rule ? 'Changes saved' : 'Repeating entry added');
    goBack();
  });

  async function togglePause(saved: Rule) {
    const next = setPaused(saved, !saved.paused, today);
    if (!(await run(() => book.saveRule(next)))) return;
    showToast(next.paused ? 'Paused' : 'Active again');
    goBack();
  }

  async function remove(saved: Rule) {
    setIsDeleting(false);
    if (!(await run(() => book.deleteRule(saved.id)))) return;
    showToast('Repeating entry deleted');
    goBack();
  }

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader
        title={rule ? 'Edit repeating entry' : 'Add repeating entry'}
        backTo="/more/repeating"
      />
      <FormProvider {...form}>
        <form
          noValidate
          className="space-y-5 pt-1"
          onSubmit={(event) => {
            void save(event);
          }}
        >
          <EntryFields saved={rule} dateLabel="Next date" />
          <div className="grid gap-5 sm:grid-cols-2">
            <Field
              label="Repeats"
              hint="In a month that is too short, the last day is used."
            >
              {(field) => (
                <select
                  {...field}
                  {...form.register('frequency')}
                  className={selectClass}
                >
                  {FREQUENCIES.map((value) => (
                    <option key={value} value={value}>
                      {FREQUENCY_NAMES[value]}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <Field
              label="Last date (optional)"
              error={errors.endDate?.message}
              hint="Leave it empty to continue without an end."
            >
              {(field) => (
                <input
                  {...field}
                  {...form.register('endDate')}
                  type="date"
                  className={inputClass}
                />
              )}
            </Field>
          </div>
          {rule && (
            <p className="px-1 text-sm text-ink-muted">
              Changes affect only future entries. Those already added stay as
              they are.
            </p>
          )}
          <FormError message={problem} />
          <button
            type="submit"
            disabled={isBlocked}
            className={`${primaryButton} w-full`}
          >
            {submitLabel(
              rule ? 'Save changes' : 'Add repeating entry',
              isBusy,
              problem,
            )}
          </button>
          {rule && (
            <div className="space-y-2 border-t border-line pt-5">
              {ruleStatus(rule) !== 'ended' && (
                <button
                  type="button"
                  disabled={isBlocked}
                  className={`${secondaryButton} w-full`}
                  onClick={() => {
                    void togglePause(rule);
                  }}
                >
                  {rule.paused ? 'Continue' : 'Pause'}
                </button>
              )}
              <button
                type="button"
                disabled={isBlocked}
                className={`${dangerButton} w-full`}
                onClick={() => {
                  setIsDeleting(true);
                }}
              >
                Delete repeating entry
              </button>
            </div>
          )}
        </form>
      </FormProvider>
      {rule && (
        <ConfirmDialog
          open={isDeleting}
          title="Delete this repeating entry?"
          text="No more entries are added. Those already added stay."
          confirmLabel="Delete"
          onClose={() => {
            setIsDeleting(false);
          }}
          onConfirm={() => {
            void remove(rule);
          }}
        />
      )}
    </div>
  );
}
