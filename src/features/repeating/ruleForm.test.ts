import { expect, test } from 'vitest';
import type { Rule } from '../../lib/recurring';
import { createRuleSchema, toRule, toRuleValues } from './ruleForm';

const TODAY = '2026-02-10';
const rule: Rule = {
  id: 'rent',
  type: 'expense',
  amountCents: 78_000,
  title: 'Rent',
  note: '',
  accountId: 'bank',
  categoryId: 'rent',
  frequency: 'monthly',
  startDate: '2026-01-31',
  nextDate: '2026-02-28',
  endDate: null,
  paused: false,
};
const values = toRuleValues(rule, TODAY);

test('saving without a change keeps the rule, so the 31st is not lost', () => {
  expect(toRule('rent', values, rule, TODAY)).toEqual(rule);
});

test('another date or rhythm starts counting again', () => {
  expect(
    toRule('rent', { ...values, date: '2026-03-05' }, rule, TODAY),
  ).toMatchObject({ startDate: '2026-03-05', nextDate: '2026-03-05' });
  expect(
    toRule('rent', { ...values, frequency: 'weekly' }, rule, TODAY),
  ).toMatchObject({ startDate: '2026-02-28', nextDate: '2026-02-28' });
});

const problems = (more: object) =>
  createRuleSchema(TODAY)
    .safeParse({ ...values, ...more })
    .error?.issues.map(({ path }) => path.join('.'));

test('accepts today, but no day in the past and no end before the start', () => {
  expect(problems({})).toBeUndefined();
  expect(problems({ date: TODAY, endDate: TODAY })).toBeUndefined();
  expect(problems({ date: '2026-02-09' })).toEqual(['date']);
  expect(problems({ endDate: '2026-02-27' })).toEqual(['endDate']);
  expect(problems({ categoryId: '' })).toEqual(['categoryId']);
});
