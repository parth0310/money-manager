-- Devices that receive notifications.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(17);

insert into auth.users (id, email) values
  ('aaaaaaaa-0000-0000-0000-000000000000', 'anna@example.com'),
  ('bbbbbbbb-0000-0000-0000-000000000000', 'ben@example.com');
insert into auth.sessions (id, user_id) values
  ('a5000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000'),
  ('a5000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000000'),
  ('b5000000-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000000');
insert into splitwise_connections (user_id, is_connected) values
  ('aaaaaaaa-0000-0000-0000-000000000000', true);

create function pg_temp.add(address text) returns void language sql as $$
  insert into public.push_devices (endpoint, p256dh, auth)
  values (address, repeat('A', 87), repeat('B', 22))
$$;

set local role authenticated;
set local request.jwt.claims = '{"sub": "aaaaaaaa-0000-0000-0000-000000000000", "role": "authenticated", "session_id": "a5000000-0000-0000-0000-000000000001"}';
select lives_ok($$select pg_temp.add('https://web.push.apple.com/phone')$$, 'Anna adds her phone');
select results_eq('select session_id from push_devices',
  $$values ('a5000000-0000-0000-0000-000000000001'::uuid)$$, 'it belongs to her session');
select throws_ok($$select pg_temp.add('https://web.push.apple.com/phone')$$, '23505', null, 'only once');
select throws_ok($$select pg_temp.add('https://example.com/phone')$$, '23514', null, 'other servers are refused');
select throws_ok($$select pg_temp.add('https://web.push.apple.com.example.com/x')$$, '23514', null, 'also similar names');
select throws_ok($$select pg_temp.add('https://example.com/web.push.apple.com/')$$, '23514', null, 'also in the path');
select throws_ok($$select pg_temp.add('http://web.push.apple.com/x')$$, '23514', null, 'also without encryption');
select throws_ok(
  $$insert into push_devices (user_id, endpoint, p256dh, auth) values
    ('bbbbbbbb-0000-0000-0000-000000000000', 'https://web.push.apple.com/x', repeat('A', 87), repeat('B', 22))$$,
  '42501', null, 'nobody can add a device for somebody else');
select throws_ok($$update push_devices set endpoint = 'https://web.push.apple.com/y'$$, '42501', null, 'or change one');
select throws_ok($$update splitwise_connections set push_key = null$$, '42501', null, 'users cannot change the key');

set local request.jwt.claims = '{"sub": "bbbbbbbb-0000-0000-0000-000000000000", "role": "authenticated", "session_id": "b5000000-0000-0000-0000-000000000001"}';
select is_empty('select * from push_devices', 'Ben does not see her phone');
select is_empty('delete from push_devices returning id', 'and cannot remove it');
select throws_ok($$select pg_temp.add('https://web.push.apple.com/ben')$$, '23503', null,
  'without Splitwise there are no notifications');

set local role service_role;
select is(count(*), 1::bigint, 'the server finds the phone') from push_devices;
select lives_ok($$select user_id from splitwise_imports where status = 'pending'$$, 'and can count what is waiting');
select throws_ok('select title, amount_cents from splitwise_imports', '42501', null, 'but not read it');

reset role;
delete from auth.sessions where id = 'a5000000-0000-0000-0000-000000000001';
select is_empty('select * from push_devices', 'signing out removes the phone');

select * from finish();
rollback;
