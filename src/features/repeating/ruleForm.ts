import { z } from 'zod';
import type { IsoDate } from '../../lib/dates';
import { FREQUENCIES, occurrenceFrom, type Rule } from '../../lib/recurring';
import { entrySchema, toEntry, toFormValues } from '../entries/entryForm';

/** Entries for days in the past are added by hand, never by surprise. */
export const createRuleSchema = (today: IsoDate) =>
  entrySchema
    .and(
      z.object({
        frequency: z.enum(FREQUENCIES),
        endDate: z.union([z.literal(''), z.iso.date('Choose a date')]),
      }),
    )
    .superRefine(({ date, endDate }, context) => {
      if (date < today) {
        context.addIssue({
          code: 'custom',
          path: ['date'],
          message: 'Choose today or a later date',
        });
      }
      if (endDate && endDate < date) {
        context.addIssue({
          code: 'custom',
          path: ['endDate'],
          message: 'Choose a date after the next one',
        });
      }
    });

export type RuleFormValues = z.infer<ReturnType<typeof createRuleSchema>>;

const shownDate = (rule: Rule, today: IsoDate) =>
  rule.nextDate >= today
    ? rule.nextDate
    : occurrenceFrom(rule.startDate, rule.frequency, today);

export const toRuleValues = (rule: Rule, today: IsoDate): RuleFormValues => ({
  ...toFormValues({ ...rule, date: shownDate(rule, today) }),
  frequency: rule.frequency,
  endDate: rule.endDate ?? '',
});

export function toRule(
  id: string,
  values: RuleFormValues,
  saved: Rule | undefined,
  today: IsoDate,
): Rule {
  const { date: nextDate, ...template } = toEntry(id, values);
  // Keeps counting from the old start, so the 31st is not lost after February.
  const isUnchanged =
    saved?.frequency === values.frequency &&
    shownDate(saved, today) === nextDate;
  return {
    ...template,
    frequency: values.frequency,
    startDate: isUnchanged ? saved.startDate : nextDate,
    nextDate,
    endDate: values.endDate || null,
    paused: saved?.paused ?? false,
  };
}
