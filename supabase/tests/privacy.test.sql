-- Proves that two users can never read or change each other's data.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(37);

insert into auth.users (id, email) values
  ('aaaaaaaa-0000-0000-0000-000000000000', 'anna@example.com'),
  ('bbbbbbbb-0000-0000-0000-000000000000', 'ben@example.com');

insert into accounts (id, user_id, name, type) values
  ('a1000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-0000-0000-000000000000', 'Anna Bank', 'bank'),
  ('b1000000-0000-0000-0000-000000000000', 'bbbbbbbb-0000-0000-0000-000000000000', 'Ben Bank', 'bank');
insert into categories (id, user_id, name, kind) values
  ('a2000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-0000-0000-000000000000', 'Anna Rent', 'expense'),
  ('b2000000-0000-0000-0000-000000000000', 'bbbbbbbb-0000-0000-0000-000000000000', 'Ben Rent', 'expense');
insert into transactions (user_id, type, amount_cents, date, category_id, account_id) values
  ('aaaaaaaa-0000-0000-0000-000000000000', 'expense', 100, '2026-01-01',
   'a2000000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000000'),
  ('bbbbbbbb-0000-0000-0000-000000000000', 'expense', 200, '2026-01-01',
   'b2000000-0000-0000-0000-000000000000', 'b1000000-0000-0000-0000-000000000000');
insert into settings (user_id, display_name) values
  ('aaaaaaaa-0000-0000-0000-000000000000', 'Anna'),
  ('bbbbbbbb-0000-0000-0000-000000000000', 'Ben');

-- Also fails when a future table is added without protection.
select is_empty(
  $$select relname from pg_class
    where relnamespace = 'public'::regnamespace and relkind in ('r', 'p') and not relrowsecurity$$,
  'every table has Row Level Security');
select is_empty(
  $$select table_name, privilege_type from information_schema.role_table_grants
    where table_schema = 'public' and grantee in ('anon', 'PUBLIC')$$,
  'visitors who are not signed in have no rights on any table');
select is_empty(
  $$select proname from pg_proc
    where pronamespace = 'public'::regnamespace and has_function_privilege('anon', oid, 'execute')$$,
  'visitors who are not signed in cannot run any function');

-- Ben is signed in.
set local role authenticated;
set local request.jwt.claims = '{"sub": "bbbbbbbb-0000-0000-0000-000000000000", "role": "authenticated"}';

select results_eq('select name from accounts', array['Ben Bank'], 'Ben sees only his accounts');
select results_eq('select name from categories', array['Ben Rent'], 'Ben sees only his categories');
select results_eq('select amount_cents from transactions', array[200::bigint], 'Ben sees only his entries');
select results_eq('select display_name from settings', array['Ben'], 'Ben sees only his settings');

select is_empty($$update accounts set name = 'x' where name = 'Anna Bank' returning id$$, 'Ben cannot change her accounts');
select is_empty($$update categories set name = 'x' where name = 'Anna Rent' returning id$$, 'Ben cannot change her categories');
select is_empty('update transactions set amount_cents = 1 where amount_cents = 100 returning id', 'Ben cannot change her entries');
select is_empty($$update settings set theme = 'dark' where display_name = 'Anna' returning id$$, 'Ben cannot change her settings');

select is_empty($$delete from transactions where user_id = 'aaaaaaaa-0000-0000-0000-000000000000' returning id$$, 'Ben cannot delete her entries');
select is_empty($$delete from accounts where user_id = 'aaaaaaaa-0000-0000-0000-000000000000' returning id$$, 'Ben cannot delete her accounts');
select is_empty($$delete from categories where user_id = 'aaaaaaaa-0000-0000-0000-000000000000' returning id$$, 'Ben cannot delete her categories');
select is_empty($$delete from settings where user_id = 'aaaaaaaa-0000-0000-0000-000000000000' returning id$$, 'Ben cannot delete her settings');

select throws_ok(
  $$insert into accounts (user_id, name, type) values ('aaaaaaaa-0000-0000-0000-000000000000', 'x', 'bank')$$,
  '42501', null, 'Ben cannot add an account for her');
select throws_ok(
  $$insert into categories (user_id, name, kind) values ('aaaaaaaa-0000-0000-0000-000000000000', 'x', 'income')$$,
  '42501', null, 'Ben cannot add a category for her');
select throws_ok(
  $$insert into transactions (user_id, type, amount_cents, date, category_id, account_id)
    values ('aaaaaaaa-0000-0000-0000-000000000000', 'expense', 1, '2026-01-01',
      'a2000000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000000')$$,
  '42501', null, 'Ben cannot add an entry for her');
select throws_ok(
  $$insert into settings (user_id, display_name) values ('aaaaaaaa-0000-0000-0000-000000000000', 'x')$$,
  '42501', null, 'Ben cannot add settings for her');

select throws_ok(
  $$update accounts set user_id = 'aaaaaaaa-0000-0000-0000-000000000000'$$,
  '42501', null, 'Ben cannot give his account to her');
select throws_ok(
  $$update transactions set user_id = 'aaaaaaaa-0000-0000-0000-000000000000'$$,
  '42501', null, 'Ben cannot give his entry to her');

select throws_ok(
  $$insert into transactions (type, amount_cents, date, category_id, account_id)
    values ('expense', 1, '2026-01-01',
      'b2000000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000000')$$,
  '23503', null, 'Ben cannot use her account in his entry');
select throws_ok(
  $$insert into transactions (type, amount_cents, date, category_id, account_id)
    values ('expense', 1, '2026-01-01',
      'a2000000-0000-0000-0000-000000000000', 'b1000000-0000-0000-0000-000000000000')$$,
  '23503', null, 'Ben cannot use her category in his entry');
select throws_ok(
  $$insert into transactions (type, amount_cents, date, account_id, to_account_id)
    values ('transfer', 1, '2026-01-01',
      'b1000000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000000')$$,
  '23503', null, 'Ben cannot transfer money to her account');
select throws_ok(
  $$update settings set last_account_id = 'a1000000-0000-0000-0000-000000000000'$$,
  '23503', null, 'Ben cannot point his settings at her account');

select lives_ok(
  $$insert into transactions (type, amount_cents, date, category_id, account_id)
    values ('expense', 300, '2026-01-02',
      'b2000000-0000-0000-0000-000000000000', 'b1000000-0000-0000-0000-000000000000')$$,
  'Ben can add his own entry');
select results_eq(
  'update transactions set amount_cents = 301 where amount_cents = 300 returning amount_cents',
  array[301::bigint], 'Ben can change his own entry');

-- Anna is signed in, and her data is untouched.
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-000000000000", "role": "authenticated"}';
select results_eq('select name from accounts', array['Anna Bank'], 'Anna sees only her unchanged account');
select results_eq('select name from categories', array['Anna Rent'], 'Anna sees only her unchanged category');
select results_eq('select amount_cents from transactions', array[100::bigint], 'Anna sees only her unchanged entry');
select results_eq('select display_name || theme from settings', array['Annalight'], 'Anna sees only her unchanged settings');

-- A signed-in request without a user finds nothing.
set local request.jwt.claims = '{"role": "authenticated"}';
select is_empty('select id from transactions', 'a request without a user sees nothing');

-- Nobody is signed in.
set local role anon;
set local request.jwt.claims = '{"role": "anon"}';
select throws_ok('select * from accounts', '42501', null, 'visitors cannot read accounts');
select throws_ok('select * from categories', '42501', null, 'visitors cannot read categories');
select throws_ok('select * from transactions', '42501', null, 'visitors cannot read entries');
select throws_ok('select * from settings', '42501', null, 'visitors cannot read settings');
select throws_ok($$select set_up_user('x')$$, '42501', null, 'visitors cannot set up a user');

select * from finish();
rollback;
