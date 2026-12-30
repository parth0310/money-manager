-- Notifications: a device can be told that Splitwise expenses wait for a review.

-- The public half of the key pair that signs the messages. The browser needs
-- it to accept messages from this server only. Empty means: not set up yet.
alter table public.splitwise_connections
  add column push_key text check (push_key ~ '^[A-Za-z0-9_-]{87}$');

create table public.push_devices (
  id uuid primary key default gen_random_uuid(),
  -- Only the person with the Splitwise connection can have a device here.
  user_id uuid not null default auth.uid()
    references public.splitwise_connections (user_id) on delete cascade,
  -- Signing out ends the session, and the device disappears with it.
  session_id uuid not null default ((auth.jwt() ->> 'session_id')::uuid)
    references auth.sessions (id) on delete cascade,
  -- The server sends to this address, so only real push services are allowed.
  endpoint text not null unique check (
    char_length(endpoint) <= 1000
    and endpoint ~ '^https://([a-z0-9-]+\.push\.apple\.com|fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com)/'
  ),
  -- The device made these keys, so only it can read a message.
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_-]{87}=?$'),
  auth text not null check (auth ~ '^[A-Za-z0-9_-]{22}(==)?$'),
  created_at timestamptz not null default now()
);
create index push_devices_user on public.push_devices (user_id);
create index push_devices_session on public.push_devices (session_id);

alter table public.push_devices enable row level security;
revoke all on public.push_devices from public, anon, authenticated;
-- User and session always come from the sign-in, never from the request.
grant select, delete, insert (id, endpoint, p256dh, auth)
  on public.push_devices to authenticated;
create policy "The owner manages their own devices" on public.push_devices
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- The server function reads the devices, removes dead ones, and counts what
-- is waiting. It cannot read amounts or titles.
grant select, delete on public.push_devices to service_role;
grant select (user_id, status) on public.splitwise_imports to service_role;
