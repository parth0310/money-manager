-- First sign-in and deleting a user.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(14);

insert into auth.users (id, email) values
  ('aaaaaaaa-0000-0000-0000-000000000000', 'anna@example.com'),
  ('bbbbbbbb-0000-0000-0000-000000000000', 'ben@example.com');

set local role authenticated;
set local request.jwt.claims = '{"sub": "bbbbbbbb-0000-0000-0000-000000000000", "role": "authenticated"}';
select set_up_user('Ben');

set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-000000000000", "role": "authenticated"}';
select is_empty('select id from settings', 'a new user is not set up yet');
select throws_ok($$select set_up_user('  ')$$, '23514', null, 'a name is needed');
select lives_ok($$select set_up_user(' Anna ')$$, 'the first sign-in creates starter data');
select lives_ok($$select set_up_user('Someone else')$$, 'repeating it is harmless');
select results_eq('select display_name from settings', array['Anna'], 'the name is kept');
select results_eq('select name from accounts order by sort_order', array['Cash', 'Bank', 'Card'], 'there are 3 starter accounts');
select results_eq('select count(*) from categories group by kind order by kind', array[12::bigint, 4::bigint], 'there are 12 expense and 4 income categories');

insert into transactions (type, amount_cents, date, category_id, account_id)
select 'expense', 500, '2026-01-01', c.id, a.id
from categories c, accounts a where c.name = 'Rent' and a.name = 'Bank';
update settings set last_account_id = (select id from accounts where name = 'Bank');

select throws_ok('select delete_my_user()', '42501', null, 'deleting needs a recent password');
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-0000-0000-0000-000000000000', 'role', 'authenticated',
  'amr', json_build_array(json_build_object('method', 'password', 'timestamp', extract(epoch from now())::bigint - 600))
)::text, true);
select throws_ok('select delete_my_user()', '42501', null, 'a password from 10 minutes ago is too old');
select set_config('request.jwt.claims', json_build_object(
  'sub', 'aaaaaaaa-0000-0000-0000-000000000000', 'role', 'authenticated',
  'amr', json_build_array(json_build_object('method', 'password', 'timestamp', extract(epoch from now())::bigint))
)::text, true);
select lives_ok('select delete_my_user()', 'a recent password allows it');

reset role;
select results_eq('select email::text from auth.users where email in (''anna@example.com'', ''ben@example.com'')', array['ben@example.com'], 'only the caller is deleted');
select is_empty($$select id from transactions where user_id = 'aaaaaaaa-0000-0000-0000-000000000000'$$, 'her entries are gone');
select is_empty($$select id from accounts where user_id = 'aaaaaaaa-0000-0000-0000-000000000000'
  union all select id from categories where user_id = 'aaaaaaaa-0000-0000-0000-000000000000'
  union all select id from settings where user_id = 'aaaaaaaa-0000-0000-0000-000000000000'$$, 'all her other data is gone');
select results_eq($$select count(*) from categories where user_id = 'bbbbbbbb-0000-0000-0000-000000000000'$$, array[16::bigint], 'Ben keeps his data');

select * from finish();
rollback;
