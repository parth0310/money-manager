-- Merging, ordering and the cleanup of deleted entries.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(15);

insert into auth.users (id, email) values
  ('aaaaaaaa-0000-0000-0000-000000000000', 'anna@example.com'),
  ('bbbbbbbb-0000-0000-0000-000000000000', 'ben@example.com');
insert into accounts (id, user_id, name, type, sort_order) values
  ('a1000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-0000-0000-000000000000', 'Bank', 'bank', 1),
  ('a1100000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-0000-0000-000000000000', 'Cash', 'cash', 2);
insert into categories (id, user_id, name, kind, sort_order) values
  ('a2000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-0000-0000-000000000000', 'WiFi', 'expense', 1),
  ('a2100000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-0000-0000-000000000000', 'Phone', 'expense', 2),
  ('a2200000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-0000-0000-000000000000', 'Salary', 'income', 1),
  ('b2000000-0000-0000-0000-000000000000', 'bbbbbbbb-0000-0000-0000-000000000000', 'Ben', 'expense', 1);
insert into transactions (user_id, type, amount_cents, date, category_id, account_id, deleted_at)
select 'aaaaaaaa-0000-0000-0000-000000000000', 'expense', amount, '2026-01-01',
  'a2000000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000000', deleted_at
from (values
  (100, null),
  (200, now() - interval '29 days'),
  (300, now() - interval '31 days')
) as entries (amount, deleted_at);

set local role authenticated;
set local request.jwt.claims = '{"sub": "bbbbbbbb-0000-0000-0000-000000000000", "role": "authenticated"}';
select throws_ok(
  $$select merge_category('b2000000-0000-0000-0000-000000000000', 'a2000000-0000-0000-0000-000000000000')$$,
  '23503', null, 'Ben cannot merge into her category');
select lives_ok(
  $$select merge_category('a2000000-0000-0000-0000-000000000000', 'b2000000-0000-0000-0000-000000000000')$$,
  'her category does not exist for Ben, so nothing happens');
select lives_ok(
  $$select order_accounts(array['a1100000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000000']::uuid[])$$,
  'ordering her accounts changes nothing');
select throws_ok(
  'select private.remove_old_deleted_entries()', '42501', null, 'users cannot run the cleanup');

set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-000000000000", "role": "authenticated"}';
select results_eq('select name from accounts order by sort_order', array['Bank', 'Cash'], 'her order is unchanged');
select is(count(*), 3::bigint, 'her categories are unchanged') from categories;

select throws_ok(
  $$select merge_category('a2000000-0000-0000-0000-000000000000', 'a2200000-0000-0000-0000-000000000000')$$,
  '23514', null, 'rejects merging expenses into income');
select throws_ok(
  $$select merge_category('a2000000-0000-0000-0000-000000000000', 'a2000000-0000-0000-0000-000000000000')$$,
  '23503', null, 'rejects merging a category into itself');
select lives_ok(
  $$select merge_category('a2000000-0000-0000-0000-000000000000', 'a2100000-0000-0000-0000-000000000000')$$,
  'merges two categories');
select lives_ok(
  $$select merge_category('a2000000-0000-0000-0000-000000000000', 'a2100000-0000-0000-0000-000000000000')$$,
  'repeating the merge is harmless');
select results_eq(
  'select distinct c.name from transactions t join categories c on c.id = t.category_id',
  array['Phone'], 'every entry moved, deleted ones too');
select is_empty($$select id from categories where name = 'WiFi'$$, 'the empty category is gone');

select order_accounts(array['a1100000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000000']::uuid[]);
select order_categories(array['a2200000-0000-0000-0000-000000000000', 'a2100000-0000-0000-0000-000000000000']::uuid[]);
select results_eq('select name from accounts order by sort_order', array['Cash', 'Bank'], 'saves the order of accounts');
select results_eq('select name from categories order by sort_order', array['Salary', 'Phone'], 'saves the order of categories');

reset role;
select private.remove_old_deleted_entries();
select results_eq(
  'select amount_cents from transactions order by 1', array[100::bigint, 200::bigint],
  'removes only entries that were deleted more than 30 days ago');

select * from finish();
rollback;
