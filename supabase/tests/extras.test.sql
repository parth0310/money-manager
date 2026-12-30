-- Repeating entries, budgets and bookmarks.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(35);

insert into auth.users (id, email) values
  ('aaaaaaaa-0000-0000-0000-000000000000', 'anna@example.com'),
  ('bbbbbbbb-0000-0000-0000-000000000000', 'ben@example.com');
insert into settings (user_id, display_name) values
  ('aaaaaaaa-0000-0000-0000-000000000000', 'Anna');
insert into accounts (id, user_id, name, type) values
  ('a1000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-0000-0000-000000000000', 'Bank', 'bank'),
  ('a1100000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-0000-0000-000000000000', 'Savings', 'savings'),
  ('b1000000-0000-0000-0000-000000000000', 'bbbbbbbb-0000-0000-0000-000000000000', 'Ben', 'bank');
insert into categories (id, user_id, name, kind) values
  ('a2000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-0000-0000-000000000000', 'Rent', 'expense'),
  ('a2100000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-0000-0000-000000000000', 'Home', 'expense'),
  ('a2200000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-0000-0000-000000000000', 'Salary', 'income'),
  ('b2000000-0000-0000-0000-000000000000', 'bbbbbbbb-0000-0000-0000-000000000000', 'Ben', 'expense');

-- Dates
select is(next_occurrence('2026-01-31', 'monthly', '2026-01-31'), '2026-02-28', 'a short month uses its last day');
select is(next_occurrence('2026-01-31', 'monthly', '2026-02-28'), '2026-03-31', 'the 31st returns afterwards');
select is(next_occurrence('2028-01-30', 'monthly', '2028-01-30'), '2028-02-29', 'a leap year has 29 February');
select is(next_occurrence('2026-12-15', 'monthly', '2026-12-15'), '2027-01-15', 'December is followed by January');
select is(next_occurrence('2028-02-29', 'yearly', '2028-02-29'), '2029-02-28', 'yearly on 29 February in a normal year');
select is(next_occurrence('2028-02-29', 'yearly', '2031-03-01'), '2032-02-29', 'and in the next leap year');
select is(next_occurrence('2026-12-28', 'weekly', '2026-12-28'), '2027-01-04', 'a week later');
select is(next_occurrence('2026-12-28', 'weekly', '2027-01-05'), '2027-01-11', 'keeps the weekday');
select is(next_occurrence('2026-05-10', 'monthly', '2026-01-01'), '2026-05-10', 'never before the start');

insert into recurring_rules
  (id, user_id, type, amount_cents, title, category_id, account_id, frequency, start_date, next_date, end_date, paused)
values
  ('a4000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-0000-0000-000000000000', 'expense', 78000, 'Rent',
    'a2000000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000000',
    'monthly', '2026-01-31', '2026-01-31', '2026-06-30', false),
  ('a4100000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-0000-0000-000000000000', 'expense', 100, 'Paused',
    'a2000000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000000',
    'monthly', '2026-01-01', '2026-01-01', null, true),
  ('a4200000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-0000-0000-000000000000', 'expense', 200, 'Today',
    'a2000000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000000', 'yearly',
    (now() at time zone 'Europe/Berlin')::date, (now() at time zone 'Europe/Berlin')::date, null, false),
  ('a4300000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-0000-0000-000000000000', 'expense', 300, 'Tomorrow',
    'a2000000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000000', 'weekly',
    (now() at time zone 'Europe/Berlin')::date + 1, (now() at time zone 'Europe/Berlin')::date + 1, null, false);
insert into recurring_rules
  (id, user_id, type, amount_cents, title, category_id, account_id, frequency, start_date, next_date, end_date)
values
  ('b4000000-0000-0000-0000-000000000000', 'bbbbbbbb-0000-0000-0000-000000000000', 'expense', 500, 'Ben',
    'b2000000-0000-0000-0000-000000000000', 'b1000000-0000-0000-0000-000000000000',
    'weekly', '2026-01-05', '2026-01-05', '2026-01-12');

set local role anon;
select throws_ok('select add_due_entries()', '42501', null, 'nobody can run it without signing in');

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-000000000000", "role": "authenticated"}';
select is(add_due_entries(), 7, 'creates all that is due');
select results_eq($$select date from transactions where title = 'Rent' order by date$$,
  array['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30', '2026-05-31', '2026-06-30']::date[],
  'on the right dates, up to and including the end');
select is(count(*), 1::bigint, 'today counts as due') from transactions where title = 'Today';
select is_empty($$select id from transactions where title in ('Paused', 'Tomorrow')$$, 'not paused or future ones');
select is(add_due_entries(), 0, 'running it again creates nothing');
select results_eq('select distinct source from transactions', array['recurring'], 'says where they come from');

update transactions set deleted_at = now() where title = 'Rent' and date = '2026-02-28';
update transactions set date = '2026-04-01' where title = 'Rent' and date = '2026-03-31';
update recurring_rules set next_date = '2026-01-31' where title = 'Rent';
select is(add_due_entries(), 0, 'even with an old date, deleted and moved entries are not created again');
select is(count(*), 7::bigint, 'the number of entries is unchanged') from transactions;
select throws_ok(
  $$insert into transactions (type, amount_cents, date, category_id, account_id, recurring_rule_id, recurring_date)
    values ('expense', 1, '2026-01-31', 'a2000000-0000-0000-0000-000000000000',
      'a1000000-0000-0000-0000-000000000000', 'a4000000-0000-0000-0000-000000000000', '2026-01-31')$$,
  '23505', null, 'the database itself refuses a second one');
select is_empty($$select id from recurring_rules where title = 'Ben'$$, 'Ben''s rule is invisible to her');

-- Bookmarks and budgets
select lives_ok(
  $$insert into bookmarks (type, amount_cents, category_id, account_id)
    values ('expense', 350, 'a2000000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000000')$$,
  'saves a bookmark');
select throws_ok(
  $$insert into bookmarks (type, amount_cents, category_id, account_id)
    values ('expense', 350, 'a2000000-0000-0000-0000-000000000000', 'b1000000-0000-0000-0000-000000000000')$$,
  '23503', null, 'not with another person''s account');
select throws_ok(
  $$insert into recurring_rules (type, amount_cents, category_id, account_id, frequency, start_date, next_date)
    values ('expense', 1, 'b2000000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000000', 'weekly', '2026-01-01', '2026-01-01')$$,
  '23503', null, 'no rule with another person''s category');
select lives_ok(
  $$insert into budgets (category_id, month, limit_cents)
    values ('a2000000-0000-0000-0000-000000000000', '2026-01-01', 80000),
      ('a2000000-0000-0000-0000-000000000000', '2026-03-01', null)$$, 'saves budgets');
select throws_ok(
  $$insert into budgets (category_id, month, limit_cents) values ('a2200000-0000-0000-0000-000000000000', '2026-01-01', 1)$$,
  '23503', null, 'no budget for income');
select throws_ok(
  $$insert into budgets (category_id, month, limit_cents) values ('a2100000-0000-0000-0000-000000000000', '2026-01-02', 1)$$,
  '23514', null, 'a budget starts with a month');
select throws_ok(
  $$insert into budgets (category_id, month, limit_cents) values ('a2000000-0000-0000-0000-000000000000', '2026-01-01', 1)$$,
  '23505', null, 'one limit per category and month');

select merge_category('a2000000-0000-0000-0000-000000000000', 'a2100000-0000-0000-0000-000000000000');
select is(
  (select count(*) from recurring_rules where category_id = 'a2100000-0000-0000-0000-000000000000')
    + (select count(*) from bookmarks where category_id = 'a2100000-0000-0000-0000-000000000000')
    + (select count(*) from budgets where category_id = 'a2100000-0000-0000-0000-000000000000'),
  7::bigint, 'merging moves rules, bookmarks and budgets');

-- Backups
create temporary table saved as select jsonb_build_object(
  'app', 'pfennig', 'version', 2,
  'settings', (select to_jsonb(s) from settings s),
  'accounts', (select jsonb_agg(a) from accounts a),
  'categories', (select jsonb_agg(c) from categories c),
  'recurring_rules', (select jsonb_agg(r) from recurring_rules r),
  'bookmarks', (select jsonb_agg(b) from bookmarks b),
  'budgets', (select jsonb_agg(b) from budgets b),
  'transactions', (select jsonb_agg(t) from transactions t where deleted_at is null)) as content;
delete from bookmarks where true;
delete from budgets where true;
delete from transactions where true;
delete from recurring_rules where true;
select lives_ok('select restore_backup(content) from saved', 'restores the new kinds of data');
select results_eq(
  'select (select count(*) from recurring_rules), (select count(*) from bookmarks), (select count(*) from budgets)',
  'values (4::bigint, 1::bigint, 2::bigint)', 'all of them are back');
select is(add_due_entries(), 0, 'restoring does not create entries twice');
select throws_ok($$select restore_backup(content - 'budgets') from saved$$, '22023', null, 'refuses a file without budgets');
select lives_ok(
  $$select restore_backup(jsonb_set(content - 'budgets' - 'bookmarks' - 'recurring_rules', '{version}', '1')
      #- '{transactions}' || '{"transactions": []}') from saved$$,
  'an older backup still works');

-- The nightly job
reset role;
select is(add_due_entries(), 2, 'the nightly job reaches everybody');
select results_eq($$select date from transactions where title = 'Ben' order by date$$,
  array['2026-01-05', '2026-01-12']::date[], 'and gives each entry to its owner');

select * from finish();
rollback;
