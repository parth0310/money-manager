-- Restoring a backup: all or nothing, and only ever the caller's own data.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(18);

insert into auth.users (id, email) values
  ('aaaaaaaa-0000-0000-0000-000000000000', 'anna@example.com'),
  ('bbbbbbbb-0000-0000-0000-000000000000', 'ben@example.com');
insert into settings (user_id, display_name) values
  ('aaaaaaaa-0000-0000-0000-000000000000', 'Anna'),
  ('bbbbbbbb-0000-0000-0000-000000000000', 'Ben');
insert into accounts (id, user_id, name, type) values
  ('a1000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-0000-0000-000000000000', 'Added later', 'bank'),
  ('b1000000-0000-0000-0000-000000000000', 'bbbbbbbb-0000-0000-0000-000000000000', 'Bens bank', 'bank');
insert into categories (id, user_id, name, kind) values
  ('a2000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-0000-0000-000000000000', 'Later', 'expense'),
  ('b2000000-0000-0000-0000-000000000000', 'bbbbbbbb-0000-0000-0000-000000000000', 'Bens category', 'expense');
insert into transactions (user_id, type, amount_cents, date, category_id, account_id) values
  ('aaaaaaaa-0000-0000-0000-000000000000', 'expense', 100, '2026-12-01',
    'a2000000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000000'),
  ('bbbbbbbb-0000-0000-0000-000000000000', 'expense', 200, '2026-12-01',
    'b2000000-0000-0000-0000-000000000000', 'b1000000-0000-0000-0000-000000000000');

create temporary table files (name text primary key, content jsonb);
grant select on files to authenticated, anon;
insert into files values ('good', '{
  "app": "pfennig", "version": 1,
  "settings": {"display_name": "Anna M", "month_start_day": 25, "theme": "dark",
    "last_account_id": "a1200000-0000-0000-0000-000000000000"},
  "accounts": [
    {"id": "a1100000-0000-0000-0000-000000000000", "name": "Bank", "type": "bank", "starting_balance_cents": -5000,
      "sort_order": 1, "archived_at": null, "created_at": "2026-01-01T10:00:00Z",
      "user_id": "bbbbbbbb-0000-0000-0000-000000000000"},
    {"id": "a1200000-0000-0000-0000-000000000000", "name": "Cash", "type": "cash", "starting_balance_cents": 0,
      "sort_order": 2, "archived_at": "2026-02-01T10:00:00Z", "created_at": "2026-01-01T10:00:00Z"}],
  "categories": [
    {"id": "a2100000-0000-0000-0000-000000000000", "name": "Rent", "kind": "expense", "icon": "home", "color": "teal",
      "sort_order": 1, "archived_at": null, "created_at": "2026-01-01T10:00:00Z"}],
  "transactions": [
    {"id": "a3100000-0000-0000-0000-000000000000", "type": "expense", "amount_cents": 78000, "date": "2026-02-01",
      "title": "Rent", "note": "", "category_id": "a2100000-0000-0000-0000-000000000000",
      "account_id": "a1100000-0000-0000-0000-000000000000", "to_account_id": null, "source": "manual",
      "created_at": "2026-02-01T10:00:00Z"},
    {"id": "a3200000-0000-0000-0000-000000000000", "type": "transfer", "amount_cents": 5000, "date": "2026-02-02",
      "title": "", "note": "", "category_id": null, "account_id": "a1100000-0000-0000-0000-000000000000",
      "to_account_id": "a1200000-0000-0000-0000-000000000000", "source": "manual",
      "created_at": "2026-02-02T10:00:00Z"}]
}');
insert into files
  select 'without entries', content - 'transactions' from files where name = 'good'
  union all
  select 'newer version', jsonb_set(content, '{version}', '4') from files where name = 'good'
  union all
  select 'bad amount', jsonb_set(content, '{transactions,1,amount_cents}', '0') from files where name = 'good'
  union all
  select 'bens account', jsonb_set(content, '{transactions,0,account_id}', '"b1000000-0000-0000-0000-000000000000"')
    from files where name = 'good'
  union all
  select 'bens id', jsonb_set(content, '{accounts,0,id}', '"b1000000-0000-0000-0000-000000000000"')
    from files where name = 'good';

set local role anon;
select throws_ok($$select restore_backup('{}')$$, '42501', null, 'nobody can restore without signing in');

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-000000000000", "role": "authenticated"}';
select throws_ok($$select restore_backup('{}')$$, '22023', null, 'refuses an empty file');
select throws_ok($$select restore_backup(content) from files where name = 'without entries'$$,
  '22023', null, 'refuses a file with a missing part');
select throws_ok($$select restore_backup(content) from files where name = 'newer version'$$,
  '22023', null, 'refuses a version it does not know');
select throws_ok($$select restore_backup(content) from files where name = 'bad amount'$$,
  '23514', null, 'refuses a file with an impossible amount');
select throws_ok($$select restore_backup(content) from files where name = 'bens account'$$,
  '23503', null, 'refuses a link to another person''s account');
select throws_ok($$select restore_backup(content) from files where name = 'bens id'$$,
  '23505', null, 'cannot take over another person''s row');
select results_eq('select name from accounts', array['Added later'], 'a refused file changes nothing');
select is(count(*), 1::bigint, 'her entry is still there') from transactions;

select lives_ok($$select restore_backup(content) from files where name = 'good'$$, 'restores a good file');
select lives_ok($$select restore_backup(content) from files where name = 'good'$$, 'repeating it is harmless');
select results_eq('select name, starting_balance_cents, archived_at is null from accounts order by sort_order',
  $$values ('Bank', -5000::bigint, true), ('Cash', 0::bigint, false)$$, 'accounts match the file');
select results_eq('select name from categories', array['Rent'], 'categories match the file');
select results_eq('select amount_cents from transactions order by date', array[78000::bigint, 5000::bigint],
  'entries match the file');
select results_eq('select display_name, month_start_day::integer, theme, last_account_id::text from settings',
  $$values ('Anna M', 25, 'dark', 'a1200000-0000-0000-0000-000000000000')$$, 'settings match the file');
select results_eq('select distinct user_id::text from accounts',
  array['aaaaaaaa-0000-0000-0000-000000000000'], 'an owner named in the file is ignored');

set local request.jwt.claims = '{"sub": "bbbbbbbb-0000-0000-0000-000000000000", "role": "authenticated"}';
select results_eq('select name from accounts', array['Bens bank'], 'Ben''s accounts are untouched');
select results_eq('select amount_cents from transactions', array[200::bigint], 'Ben''s entries are untouched');

select * from finish();
rollback;
