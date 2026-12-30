-- The automatic sync with Splitwise.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(10);

insert into auth.users (id, email) values
  ('aaaaaaaa-0000-0000-0000-000000000000', 'anna@example.com');
insert into splitwise_connections (user_id, is_connected) values
  ('aaaaaaaa-0000-0000-0000-000000000000', true);
create function pg_temp.token() returns text language sql security definer as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'splitwise_schedule_token'
$$;

select matches(pg_temp.token(), '^[0-9a-f]{64}$', 'the token is long and random');
select results_eq($$select schedule from cron.job where jobname = 'sync-splitwise'$$,
  array['23 */6 * * *'], 'runs every 6 hours');
select lives_ok('select private.start_scheduled_sync()', 'can be started');
select is(count(*), 0::bigint, 'but contacts nobody without an address') from net.http_request_queue;

select vault.create_secret('http://localhost:9/nobody', 'splitwise_sync_url');
select private.start_scheduled_sync();
select results_eq($$select url, headers ->> 'x-schedule-token' = pg_temp.token() from net.http_request_queue$$,
  $$values ('http://localhost:9/nobody', true)$$, 'asks the function, with the token');

set local role service_role;
select is(count(*), 1::bigint, 'the right token finds the connection')
  from scheduled_sync_connection(pg_temp.token());
select is(count(*), 0::bigint, 'a wrong token finds nothing') from scheduled_sync_connection('wrong');
select is(count(*), 0::bigint, 'no token finds nothing') from scheduled_sync_connection(null);

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-000000000000", "role": "authenticated"}';
select throws_ok($$select * from scheduled_sync_connection('x')$$, '42501', null, 'users cannot ask for it');
select throws_ok('select private.start_scheduled_sync()', '42501', null, 'nor start the schedule');

select * from finish();
rollback;
