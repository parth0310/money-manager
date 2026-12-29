-- Proves that the database itself refuses impossible entries.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(21);

insert into auth.users (id, email) values
  ('aaaaaaaa-0000-0000-0000-000000000000', 'anna@example.com');
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-000000000000", "role": "authenticated"}';

insert into accounts (id, name, type) values
  ('a1000000-0000-0000-0000-000000000000', 'Bank', 'bank'),
  ('a1100000-0000-0000-0000-000000000000', 'Cash', 'cash'),
  ('a1200000-0000-0000-0000-000000000000', 'Unused', 'other');
insert into categories (id, name, kind) values
  ('a2000000-0000-0000-0000-000000000000', 'Rent', 'expense'),
  ('a2100000-0000-0000-0000-000000000000', 'Salary', 'income');

prepare add_entry(text, bigint, text, uuid, uuid, uuid) as
  insert into transactions (type, amount_cents, date, category_id, account_id, to_account_id)
  values ($1, $2, $3::date, $4, $5, $6);

select lives_ok($$execute add_entry('expense', 1, '2026-01-31', 'a2000000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000000', null)$$, 'accepts an expense');
select lives_ok($$execute add_entry('income', 1000000000, '2026-01-31', 'a2100000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000000', null)$$, 'accepts an income');
select lives_ok($$execute add_entry('transfer', 5, '2026-01-31', null, 'a1000000-0000-0000-0000-000000000000', 'a1100000-0000-0000-0000-000000000000')$$, 'accepts a transfer');

select throws_ok($$execute add_entry('expense', 0, '2026-01-31', 'a2000000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000000', null)$$, '23514', null, 'rejects an amount of zero');
select throws_ok($$execute add_entry('expense', -5, '2026-01-31', 'a2000000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000000', null)$$, '23514', null, 'rejects a negative amount');
select throws_ok($$execute add_entry('expense', 1000000001, '2026-01-31', 'a2000000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000000', null)$$, '23514', null, 'rejects an impossibly large amount');
select throws_ok($$execute add_entry('gift', 5, '2026-01-31', 'a2000000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000000', null)$$, '23514', null, 'rejects an unknown type');
select throws_ok($$execute add_entry('expense', 5, '2026-02-30', 'a2000000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000000', null)$$, '22008', null, 'rejects a date that does not exist');
select throws_ok($$execute add_entry('transfer', 5, '2026-01-31', null, 'a1000000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000000')$$, '23514', null, 'rejects a transfer to the same account');
select throws_ok($$execute add_entry('transfer', 5, '2026-01-31', null, 'a1000000-0000-0000-0000-000000000000', null)$$, '23514', null, 'rejects a transfer without a second account');
select throws_ok($$execute add_entry('transfer', 5, '2026-01-31', 'a2000000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000000', 'a1100000-0000-0000-0000-000000000000')$$, '23514', null, 'rejects a transfer with a category');
select throws_ok($$execute add_entry('expense', 5, '2026-01-31', null, 'a1000000-0000-0000-0000-000000000000', null)$$, '23514', null, 'rejects an expense without a category');
select throws_ok($$execute add_entry('expense', 5, '2026-01-31', 'a2000000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000000', 'a1100000-0000-0000-0000-000000000000')$$, '23514', null, 'rejects an expense with a second account');
select throws_ok($$execute add_entry('income', 5, '2026-01-31', 'a2000000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000000', null)$$, '23503', null, 'rejects income in an expense category');

select throws_ok($$delete from accounts where name = 'Bank'$$, '23503', null, 'keeps an account that has entries');
select throws_ok($$delete from categories where name = 'Rent'$$, '23503', null, 'keeps a category that has entries');
select lives_ok($$delete from accounts where name = 'Unused'$$, 'deletes an account without entries');
select throws_ok($$insert into accounts (name, type) values ('   ', 'bank')$$, '23514', null, 'rejects an empty account name');
select throws_ok($$insert into accounts (name, type) values ('x', 'crypto')$$, '23514', null, 'rejects an unknown account type');
select throws_ok($$insert into settings (display_name, month_start_day) values ('Anna', 32)$$, '23514', null, 'rejects a month that starts on day 32');
select lives_ok($$insert into settings (display_name, last_account_id) values ('Anna', 'a1100000-0000-0000-0000-000000000000')$$, 'accepts complete settings');

select * from finish();
rollback;
