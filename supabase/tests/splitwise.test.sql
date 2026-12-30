-- Splitwise: adding, changing, deleting, ignoring and syncing twice.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(47);

insert into auth.users (id, email) values
  ('aaaaaaaa-0000-0000-0000-000000000000', 'anna@example.com'),
  ('bbbbbbbb-0000-0000-0000-000000000000', 'ben@example.com');
insert into settings (user_id, display_name) values
  ('aaaaaaaa-0000-0000-0000-000000000000', 'Anna');
insert into accounts (id, user_id, name, type) values
  ('a1000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-0000-0000-000000000000', 'Bank', 'bank');
insert into categories (id, user_id, name, kind) values
  ('a2000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-0000-0000-000000000000', 'Food', 'expense'),
  ('a2100000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-0000-0000-000000000000', 'Fun', 'expense');

-- What the server function sends for one expense.
create function pg_temp.share(id bigint, cents bigint, title text, at text default '2027-01-10', day text default '2027-01-10')
returns jsonb language sql as $$
  select jsonb_build_object('kind', 'share', 'external_id', id, 'external_updated_at', at::timestamptz,
    'date', day, 'title', title, 'amount_cents', cents, 'reason', null)
$$;
create function pg_temp.other(id bigint, why text, at text default '2027-01-10')
returns jsonb language sql as $$
  select pg_temp.share(id, null, 'Other', at) || jsonb_build_object('kind', 'unsupported', 'reason', why)
$$;
create function pg_temp.gone(id bigint, at text)
returns jsonb language sql as $$
  select jsonb_build_object('kind', 'gone', 'external_id', id, 'external_updated_at', at::timestamptz)
$$;
create function pg_temp.sync(variadic items jsonb[])
returns text language sql as $$
  select concat_ws(' ', r ->> 'added', r ->> 'updated', r ->> 'deleted', r ->> 'not_imported')
  from apply_splitwise('aaaaaaaa-0000-0000-0000-000000000000', to_jsonb(items), 0, '2027-01-20') r
$$;
create function pg_temp.import_id(external bigint)
returns uuid language sql as $$ select id from splitwise_imports where external_id = external $$;

select throws_ok($$select pg_temp.sync(pg_temp.share(1, 200, 'Pizza'))$$, '42501', null,
  'nothing arrives without a connection');
insert into splitwise_connections (user_id) values ('aaaaaaaa-0000-0000-0000-000000000000');
select throws_ok($$insert into splitwise_connections (user_id) values ('bbbbbbbb-0000-0000-0000-000000000000')$$,
  '23505', null, 'only one person can have the connection');

set local role authenticated;
set local request.jwt.claims = '{"sub": "bbbbbbbb-0000-0000-0000-000000000000", "role": "authenticated"}';
select is(count(*), 0::bigint, 'Ben does not see the connection') from splitwise_connections;
select is_empty('update splitwise_connections set is_connected = true returning user_id', 'and cannot switch it on');
select throws_ok($$insert into splitwise_connections (user_id) values ('bbbbbbbb-0000-0000-0000-000000000000')$$,
  '42501', null, 'nor create his own');
select throws_ok($$select apply_splitwise('aaaaaaaa-0000-0000-0000-000000000000', '[]', 0, now())$$,
  '42501', null, 'a signed-in user cannot call the function of the server');

set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-000000000000", "role": "authenticated"}';
select isnt_empty('update splitwise_connections set is_connected = true returning user_id', 'Anna connects');
select throws_ok($$update splitwise_connections set start_date = '2020-01-01'$$, '42501', null,
  'the start date is fixed');

reset role;
set local request.jwt.claims = '';
select is(pg_temp.sync(
  pg_temp.share(1, 200, 'Pizza'), pg_temp.share(2, 600, 'Cinema'), pg_temp.share(3, 100, 'Old', day => '2026-12-31'),
  pg_temp.other(4, 'currency'), pg_temp.gone(5, '2027-01-10')), '2 0 0 1', 'the first sync');
select is(pg_temp.sync(
  pg_temp.share(1, 200, 'Pizza'), pg_temp.share(2, 600, 'Cinema'), pg_temp.other(4, 'currency')), '0 0 0 0',
  'syncing twice changes nothing');
select is(count(*), 3::bigint, 'and creates no duplicate') from splitwise_imports;
select is(count(*), 0::bigint, 'nothing counts before it is approved') from transactions;
select is(last_sync_at, '2027-01-20'::timestamptz, 'remembers the time') from splitwise_connections;

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-000000000000", "role": "authenticated"}';
select lives_ok($$select approve_import(pg_temp.import_id(1), 'a3000000-0000-0000-0000-000000000000',
  'a2000000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000000', 'Yummy')$$, 'approves');
select lives_ok($$select approve_import(pg_temp.import_id(1), 'a3000000-0000-0000-0000-000000000000',
  'a2000000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000000', 'Yummy')$$, 'repeating it is harmless');
select throws_ok($$select approve_import(pg_temp.import_id(1), 'a3100000-0000-0000-0000-000000000000',
  'a2000000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000000', '')$$, 'PF001', null,
  'but not with another entry');
select throws_ok($$select approve_import(pg_temp.import_id(4), 'a3100000-0000-0000-0000-000000000000',
  'a2000000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000000', '')$$, 'PF001', null,
  'nor an expense that is not in euros');
select results_eq('select type, amount_cents, title, source from transactions',
  $$values ('expense', 200::bigint, 'Pizza', 'splitwise')$$, 'only the share is an expense');
update transactions set amount_cents = 1, title = 'x', date = '2027-05-05',
  category_id = 'a2100000-0000-0000-0000-000000000000', note = 'Mine';
select results_eq('select amount_cents, title, date::text, note from transactions',
  $$values (200::bigint, 'Pizza', '2027-01-10', 'Mine')$$, 'the user changes only category, account and note');
select review_import(pg_temp.import_id(2), 'ignore');

reset role;
set local request.jwt.claims = '';
select is(pg_temp.sync(
  pg_temp.share(1, 250, 'Pizza night', '2027-01-12', '2027-01-11'), pg_temp.share(2, 700, 'Cinema', '2027-01-12')),
  '0 1 0 0', 'a changed expense');
select results_eq('select amount_cents, title, date::text, note, category_id::text from transactions',
  $$values (250::bigint, 'Pizza night', '2027-01-11', 'Mine', 'a2100000-0000-0000-0000-000000000000')$$,
  'updates the entry and keeps the choices of the user');
select is(status, 'ignored', 'ignored stays ignored') from splitwise_imports where external_id = 2;
select is(pg_temp.sync(pg_temp.share(1, 1, 'Old answer', '2027-01-11')), '0 0 0 0', 'an older answer is not used');

select is(pg_temp.sync(pg_temp.other(1, 'currency', '2027-01-13')), '0 1 0 0', 'the currency changes');
select is(amount_cents, 250::bigint, 'the entry keeps its amount') from transactions;
select is(status || ' ' || reason, 'approved currency', 'and is marked') from splitwise_imports where external_id = 1;
select is(pg_temp.sync(pg_temp.share(1, 300, 'Pizza', '2027-01-14')), '0 1 0 0', 'and back');
select is(reason, null, 'the mark is gone') from splitwise_imports where external_id = 1;

-- Deleting in the app
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-000000000000", "role": "authenticated"}';
update transactions set deleted_at = now();
select is(status, 'ignored', 'deleting the entry ignores the expense') from splitwise_imports where external_id = 1;
reset role;
set local request.jwt.claims = '';
select is(pg_temp.sync(pg_temp.share(1, 350, 'Pizza', '2027-01-15')), '0 0 0 0', 'so a change does not bring it back');
select isnt(deleted_at, null, 'it stays deleted') from transactions;
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-000000000000", "role": "authenticated"}';
update transactions set deleted_at = null;
select is(amount_cents, 350::bigint, 'Undo uses the newest amount') from transactions;
select is(status, 'approved', 'and approves it again') from splitwise_imports where external_id = 1;

-- Deleting in Splitwise
reset role;
set local request.jwt.claims = '';
select is(pg_temp.sync(pg_temp.gone(1, '2027-01-16'), pg_temp.gone(2, '2027-01-16')), '0 0 1 0', 'deleted in Splitwise');
select isnt(deleted_at, null, 'removes the entry') from transactions;
select is(pg_temp.sync(pg_temp.gone(1, '2027-01-16')), '0 0 0 0', 'once');
select is(pg_temp.sync(pg_temp.share(1, 350, 'Pizza', '2027-01-17')), '0 1 0 0', 'restored in Splitwise');
select is(status, 'pending', 'waits for a new decision') from splitwise_imports where external_id = 1;

-- Problems
select is(apply_splitwise('aaaaaaaa-0000-0000-0000-000000000000', '[]', 1, '2027-02-01') ->> 'failed', '1',
  'one expense could not be read');
select is(last_sync_at, '2027-01-20'::timestamptz, 'so it is asked for again') from splitwise_connections;
select lives_ok($$select apply_splitwise('aaaaaaaa-0000-0000-0000-000000000000', null, 0, '2027-02-01', 'busy')$$,
  'a failed sync appears in the history');
select is(last_sync_at, '2027-01-20'::timestamptz, 'and changes nothing') from splitwise_connections;

-- Disconnecting
set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-000000000000", "role": "authenticated"}';
select review_import(pg_temp.import_id(2), 'bring_back');
select is(status, 'pending', 'an ignored expense can come back') from splitwise_imports where external_id = 2;
select approve_import(pg_temp.import_id(2), 'a3200000-0000-0000-0000-000000000000',
  'a2000000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000000', '');
select disconnect_splitwise(false);
select is(count(*), 1::bigint, 'entries can stay') from transactions where deleted_at is null;
select disconnect_splitwise(true);
select is(count(*), 0::bigint, 'or be deleted') from transactions where deleted_at is null;
select is(count(*), 0::bigint, 'with everything imported') from splitwise_imports;
reset role;
set local request.jwt.claims = '';
select throws_ok($$select pg_temp.sync(pg_temp.share(9, 100, 'Late'))$$, '42501', null, 'nothing arrives after disconnecting');

select * from finish();
rollback;
