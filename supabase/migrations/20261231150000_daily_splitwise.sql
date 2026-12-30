-- Syncs with Splitwise every 6 hours, also while the app is closed.

create extension if not exists pg_net;

-- Proves to the server function that the database is asking. It is made here
-- at random, nobody ever sees it, and all it can do is start a sync.
select vault.create_secret(
  encode(extensions.gen_random_bytes(32), 'hex'),
  'splitwise_schedule_token',
  'Lets the database start a sync with Splitwise'
);

-- Gives the server function the one active connection, if the token is right.
create function public.scheduled_sync_connection(token text)
returns table (
  user_id uuid, start_date date, is_connected boolean, last_sync_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.user_id, c.start_date, c.is_connected, c.last_sync_at
  from public.splitwise_connections c
  where exists (
    select from vault.decrypted_secrets s
    where s.name = 'splitwise_schedule_token' and s.decrypted_secret = token
  );
$$;
revoke execute on function public.scheduled_sync_connection(text)
  from public, anon, authenticated;
grant execute on function public.scheduled_sync_connection(text) to service_role;

-- Does nothing without a connection. The address of the function is saved only
-- in the real project, so a test database never contacts it.
create function private.start_scheduled_sync()
returns void
language sql
set search_path = ''
as $$
  select net.http_post(
    url := address.decrypted_secret,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-schedule-token', token.decrypted_secret
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 120000
  )
  from vault.decrypted_secrets address, vault.decrypted_secrets token
  where address.name = 'splitwise_sync_url'
    and token.name = 'splitwise_schedule_token'
    and exists (select from public.splitwise_connections where is_connected);
$$;
revoke execute on function private.start_scheduled_sync() from public, anon, authenticated;

select cron.schedule(
  'sync-splitwise',
  '23 */6 * * *',
  'select private.start_scheduled_sync()'
);
