-- Splitwise: only the owner's own share of an expense is imported.

-- Exists only for the person whose Splitwise key the server has. Users cannot
-- create this row themselves, so the feature stays closed to everybody else.
create table public.splitwise_connections (
  user_id uuid primary key references auth.users (id) on delete cascade,
  -- Older expenses may have been typed in by hand already.
  start_date date not null default '2027-01-01',
  is_connected boolean not null default false,
  -- Everything that changed in Splitwise before this moment has arrived.
  last_sync_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- There is one key, so there can be only one row.
create unique index splitwise_connections_only_one on public.splitwise_connections ((true));

alter table public.transactions add constraint transactions_id_user unique (id, user_id);

create table public.splitwise_imports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  external_id bigint not null,
  external_updated_at timestamptz not null,
  date date not null check (date between '1900-01-01' and '2200-12-31'),
  title text not null default '' check (char_length(title) <= 80),
  -- The user's own share. Empty when it is not in euros.
  amount_cents bigint check (amount_cents between 1 and 1000000000),
  status text not null
    check (status in ('pending', 'approved', 'ignored', 'deleted', 'unsupported')),
  -- Why it cannot be imported by itself.
  reason text check (reason in ('currency', 'several_payers')),
  transaction_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Makes a second import of the same expense impossible.
  unique (user_id, external_id),
  check (status <> 'pending' or (amount_cents is not null and reason is null)),
  check (status <> 'unsupported' or reason is not null),
  constraint splitwise_imports_transaction foreign key (transaction_id, user_id)
    references public.transactions (id, user_id) on delete set null (transaction_id)
);
create index splitwise_imports_transaction
  on public.splitwise_imports (transaction_id, user_id) where transaction_id is not null;

create table public.splitwise_syncs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  finished_at timestamptz not null default now(),
  added integer not null default 0,
  updated integer not null default 0,
  deleted integer not null default 0,
  failed integer not null default 0,
  not_imported integer not null default 0,
  -- A short code if the whole sync failed.
  problem text check (problem ~ '^[a-z_]{1,30}$')
);
create index splitwise_syncs_user on public.splitwise_syncs (user_id, finished_at desc);

create trigger touch_updated_at before update on public.splitwise_connections
  for each row execute function public.touch_updated_at();
create trigger touch_updated_at before update on public.splitwise_imports
  for each row execute function public.touch_updated_at();

alter table public.splitwise_connections enable row level security;
alter table public.splitwise_imports enable row level security;
alter table public.splitwise_syncs enable row level security;
revoke all on public.splitwise_connections, public.splitwise_imports, public.splitwise_syncs
  from public, anon, authenticated;
grant select, update (is_connected, last_sync_at) on public.splitwise_connections to authenticated;
grant select, insert, update, delete on public.splitwise_imports to authenticated;
grant select on public.splitwise_syncs to authenticated;
grant select, insert on public.splitwise_connections to service_role;

create policy "The owner sees the connection" on public.splitwise_connections
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "The owner connects and disconnects" on public.splitwise_connections
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Users manage their own imports" on public.splitwise_imports
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Users see their own sync history" on public.splitwise_syncs
  for select to authenticated using ((select auth.uid()) = user_id);

-- Keeps an imported entry and its import together. Splitwise decides amount,
-- date and title. A signed-in user decides everything else.
create function public.protect_imported_entry()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  import public.splitwise_imports;
begin
  if (select auth.uid()) is null then
    return new;
  end if;
  new.source := old.source;
  new.type := old.type;
  new.amount_cents := old.amount_cents;
  new.date := old.date;
  new.title := old.title;

  if old.deleted_at is null and new.deleted_at is not null then
    -- Otherwise the next change in Splitwise would bring it back.
    update public.splitwise_imports set status = 'ignored'
    where transaction_id = old.id and status = 'approved';
  elsif old.deleted_at is not null and new.deleted_at is null then
    update public.splitwise_imports set status = 'approved'
    where transaction_id = old.id and status = 'ignored'
    returning * into import;
    -- It may have changed in Splitwise in the meantime.
    if import.id is not null then
      new.amount_cents := coalesce(import.amount_cents, old.amount_cents);
      new.date := import.date;
      new.title := import.title;
    end if;
  end if;
  return new;
end;
$$;
create trigger protect_imported_entry before update on public.transactions
  for each row when (old.source = 'splitwise')
  execute function public.protect_imported_entry();

-- Saves the result of one sync, all of it or nothing. Only the server function
-- can call this. Repeating it with the same changes has no effect.
create function public.apply_splitwise(
  target_user uuid,
  changes jsonb,
  failed_count integer,
  synced_until timestamptz,
  sync_problem text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  connection public.splitwise_connections;
  change record;
  saved public.splitwise_imports;
  next_status text;
  is_same boolean;
  added_count integer := 0;
  updated_count integer := 0;
  deleted_count integer := 0;
  other_count integer := 0;
begin
  -- Two syncs at the same moment wait for each other here.
  select * into connection from public.splitwise_connections
  where user_id = target_user and is_connected for update;
  if not found then
    raise exception 'Splitwise is not connected' using errcode = '42501';
  end if;

  if sync_problem is null then
    for change in
      select * from jsonb_to_recordset(changes) as sent (
        kind text, external_id bigint, external_updated_at timestamptz,
        date date, title text, amount_cents bigint, reason text
      )
    loop
      select * into saved from public.splitwise_imports
      where user_id = target_user and external_id = change.external_id;

      if saved.id is null then
        continue when change.kind = 'gone' or change.date < connection.start_date;
        insert into public.splitwise_imports
          (user_id, external_id, external_updated_at, date, title, amount_cents, reason, status)
        values
          (target_user, change.external_id, change.external_updated_at, change.date,
           change.title, change.amount_cents, change.reason,
           case change.kind when 'share' then 'pending' else 'unsupported' end);
        if change.kind = 'share' then
          added_count := added_count + 1;
        else
          other_count := other_count + 1;
        end if;
        continue;
      end if;

      -- An older answer must never undo a newer one.
      continue when change.external_updated_at < saved.external_updated_at;

      if change.kind = 'gone' then
        -- Ignored stays ignored.
        continue when saved.status in ('deleted', 'ignored');
        update public.splitwise_imports
        set status = 'deleted', external_updated_at = change.external_updated_at
        where id = saved.id;
        update public.transactions set deleted_at = now()
        where id = saved.transaction_id and deleted_at is null;
        deleted_count := deleted_count + 1;
        continue;
      end if;

      next_status := case
        when saved.status in ('approved', 'ignored') then saved.status
        when change.kind = 'share' then 'pending'
        else 'unsupported'
      end;
      is_same := next_status = saved.status
        and change.date = saved.date
        and change.title = saved.title
        and change.amount_cents is not distinct from saved.amount_cents
        and change.reason is not distinct from saved.reason;
      -- An approved entry keeps its last known amount if the new one is unclear.
      update public.splitwise_imports
      set status = next_status,
        external_updated_at = change.external_updated_at,
        date = change.date,
        title = change.title,
        amount_cents = change.amount_cents,
        reason = change.reason,
        transaction_id = case
          when next_status in ('approved', 'ignored') then saved.transaction_id
        end
      where id = saved.id;
      continue when is_same or next_status = 'ignored';
      if next_status = 'approved' and change.kind = 'share' then
        update public.transactions
        set amount_cents = change.amount_cents, date = change.date, title = change.title
        where id = saved.transaction_id;
      end if;
      updated_count := updated_count + 1;
    end loop;

    -- If one expense could not be read, the next sync asks for it again.
    if failed_count = 0 then
      update public.splitwise_connections
      set last_sync_at = greatest(last_sync_at, synced_until)
      where user_id = target_user;
    end if;
  end if;

  insert into public.splitwise_syncs
    (user_id, added, updated, deleted, failed, not_imported, problem)
  values
    (target_user, added_count, updated_count, deleted_count, failed_count, other_count, sync_problem);
  delete from public.splitwise_syncs
  where user_id = target_user and id not in (
    select id from public.splitwise_syncs
    where user_id = target_user order by finished_at desc limit 50
  );
  return jsonb_build_object(
    'added', added_count, 'updated', updated_count, 'deleted', deleted_count,
    'failed', failed_count, 'not_imported', other_count
  );
end;
$$;

-- Turns a waiting expense into an entry. The id of the entry comes from the
-- device, so repeating it never creates a second one.
create function public.approve_import(
  import_id uuid, entry_id uuid, category uuid, account uuid, entry_note text
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  import public.splitwise_imports;
begin
  select * into import from public.splitwise_imports where id = import_id for update;
  if import.status = 'approved' and import.transaction_id = entry_id then
    return;
  end if;
  if import.status is distinct from 'pending' then
    raise exception 'This expense is no longer waiting' using errcode = 'PF001';
  end if;
  insert into public.transactions
    (id, type, amount_cents, date, title, note, category_id, account_id, source)
  values
    (entry_id, 'expense', import.amount_cents, import.date, import.title, entry_note,
     category, account, 'splitwise');
  update public.splitwise_imports set status = 'approved', transaction_id = entry_id
  where id = import_id;
end;
$$;

-- Ignores a waiting expense, brings an ignored one back, or confirms that an
-- approved one was checked.
create function public.review_import(import_id uuid, decision text)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  case decision
    when 'ignore' then
      update public.splitwise_imports set status = 'ignored'
      where id = import_id and status in ('pending', 'unsupported');
    when 'bring_back' then
      update public.splitwise_imports
      set status = case when reason is null then 'pending' else 'unsupported' end,
        transaction_id = null
      where id = import_id and status = 'ignored';
    when 'checked' then
      update public.splitwise_imports set reason = null
      where id = import_id and status = 'approved';
    else
      raise exception 'Unknown decision' using errcode = '22023';
  end case;
end;
$$;

-- Everything is fetched again after connecting the next time.
create function public.disconnect_splitwise(delete_entries boolean)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
begin
  update public.splitwise_connections set is_connected = false, last_sync_at = null
  where user_id = caller;
  if delete_entries then
    delete from public.splitwise_imports where user_id = caller;
    update public.transactions set deleted_at = now()
    where user_id = caller and source = 'splitwise' and deleted_at is null;
  end if;
end;
$$;

revoke execute on function public.protect_imported_entry() from public, anon, authenticated;
revoke execute on function public.apply_splitwise(uuid, jsonb, integer, timestamptz, text)
  from public, anon, authenticated;
revoke execute on function public.approve_import(uuid, uuid, uuid, uuid, text) from public, anon;
revoke execute on function public.review_import(uuid, text) from public, anon;
revoke execute on function public.disconnect_splitwise(boolean) from public, anon;
grant execute on function public.apply_splitwise(uuid, jsonb, integer, timestamptz, text) to service_role;
grant execute on function public.approve_import(uuid, uuid, uuid, uuid, text) to authenticated;
grant execute on function public.review_import(uuid, text) to authenticated;
grant execute on function public.disconnect_splitwise(boolean) to authenticated;

-- Version 3 of the backup adds the imports. Older versions can still be read.
create or replace function public.restore_backup(backup jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
  version integer;
begin
  if caller is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;

  version := case backup -> 'version'
    when '1'::jsonb then 1
    when '2'::jsonb then 2
    when '3'::jsonb then 3
  end;
  -- An incomplete file must never empty the account.
  if (backup ->> 'app') is distinct from 'pfennig'
    or version is null
    or jsonb_typeof(backup -> 'settings') is distinct from 'object'
    or jsonb_typeof(backup -> 'accounts') is distinct from 'array'
    or jsonb_typeof(backup -> 'categories') is distinct from 'array'
    or jsonb_typeof(backup -> 'transactions') is distinct from 'array'
    or (version >= 2 and (
      jsonb_typeof(backup -> 'recurring_rules') is distinct from 'array'
      or jsonb_typeof(backup -> 'bookmarks') is distinct from 'array'
      or jsonb_typeof(backup -> 'budgets') is distinct from 'array'
    ))
    or (version = 3
      and jsonb_typeof(backup -> 'splitwise_imports') is distinct from 'array') then
    raise exception 'This is not a complete backup' using errcode = '22023';
  end if;
  if version = 1 then
    backup := backup || '{"recurring_rules": [], "bookmarks": [], "budgets": []}'::jsonb;
  end if;

  if version < 3 then
    backup := backup || '{"splitwise_imports": []}'::jsonb;
  end if;

  delete from public.splitwise_imports where user_id = caller;
  delete from public.transactions where user_id = caller;
  delete from public.recurring_rules where user_id = caller;
  delete from public.bookmarks where user_id = caller;
  delete from public.budgets where user_id = caller;
  delete from public.accounts where user_id = caller;
  delete from public.categories where user_id = caller;

  insert into public.accounts
    (id, user_id, name, type, starting_balance_cents, sort_order, archived_at, created_at)
  select id, caller, name, type, starting_balance_cents, sort_order, archived_at, created_at
  from jsonb_to_recordset(backup -> 'accounts') as saved (
    id uuid, name text, type text, starting_balance_cents bigint,
    sort_order integer, archived_at timestamptz, created_at timestamptz
  );

  insert into public.categories
    (id, user_id, name, kind, icon, color, sort_order, archived_at, created_at)
  select id, caller, name, kind, icon, color, sort_order, archived_at, created_at
  from jsonb_to_recordset(backup -> 'categories') as saved (
    id uuid, name text, kind text, icon text, color text,
    sort_order integer, archived_at timestamptz, created_at timestamptz
  );

  insert into public.recurring_rules
    (id, user_id, type, amount_cents, title, note, category_id, account_id,
     to_account_id, frequency, start_date, next_date, end_date, paused, created_at)
  select id, caller, type, amount_cents, title, note, category_id, account_id,
    to_account_id, frequency, start_date, next_date, end_date, paused, created_at
  from jsonb_to_recordset(backup -> 'recurring_rules') as saved (
    id uuid, type text, amount_cents bigint, title text, note text,
    category_id uuid, account_id uuid, to_account_id uuid, frequency text,
    start_date date, next_date date, end_date date, paused boolean,
    created_at timestamptz
  );

  insert into public.bookmarks
    (id, user_id, type, amount_cents, title, note, category_id, account_id,
     to_account_id, created_at)
  select id, caller, type, amount_cents, title, note, category_id, account_id,
    to_account_id, created_at
  from jsonb_to_recordset(backup -> 'bookmarks') as saved (
    id uuid, type text, amount_cents bigint, title text, note text,
    category_id uuid, account_id uuid, to_account_id uuid, created_at timestamptz
  );

  insert into public.budgets (user_id, category_id, month, limit_cents)
  select caller, category_id, month, limit_cents
  from jsonb_to_recordset(backup -> 'budgets') as saved (
    category_id uuid, month date, limit_cents bigint
  );

  insert into public.transactions
    (id, user_id, type, amount_cents, date, title, note, category_id,
     account_id, to_account_id, source, recurring_rule_id, recurring_date, created_at)
  select id, caller, type, amount_cents, date, title, note, category_id,
    account_id, to_account_id, source, recurring_rule_id, recurring_date, created_at
  from jsonb_to_recordset(backup -> 'transactions') as saved (
    id uuid, type text, amount_cents bigint, date date, title text, note text,
    category_id uuid, account_id uuid, to_account_id uuid, source text,
    recurring_rule_id uuid, recurring_date date, created_at timestamptz
  );

  insert into public.splitwise_imports
    (id, user_id, external_id, external_updated_at, date, title, amount_cents,
     status, reason, transaction_id, created_at)
  select id, caller, external_id, external_updated_at, date, title, amount_cents,
    status, reason, transaction_id, created_at
  from jsonb_to_recordset(backup -> 'splitwise_imports') as saved (
    id uuid, external_id bigint, external_updated_at timestamptz, date date,
    title text, amount_cents bigint, status text, reason text,
    transaction_id uuid, created_at timestamptz
  );
  -- The next sync has to ask for everything that changed since the backup.
  update public.splitwise_connections set last_sync_at = null where user_id = caller;

  update public.settings
  set display_name = saved.display_name,
    month_start_day = saved.month_start_day,
    theme = saved.theme,
    last_account_id = saved.last_account_id
  from jsonb_to_record(backup -> 'settings') as saved (
    display_name text, month_start_day smallint, theme text, last_account_id uuid
  )
  where settings.user_id = caller;
end;
$$;
