-- Backup reminder and restore.

alter table public.settings add column last_backup_at timestamptz;

-- Replaces the caller's data with the content of a backup file. Everything
-- happens in one step: if any part is refused, nothing changes.
-- It runs with the caller's own rights, so the privacy rules still apply, and
-- it never reads an owner from the file: all rows belong to the caller.
create function public.restore_backup(backup jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
begin
  if caller is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;

  -- An incomplete file must never empty the account.
  if (backup ->> 'app') is distinct from 'pfennig'
    or (backup -> 'version') is distinct from '1'::jsonb
    or jsonb_typeof(backup -> 'settings') is distinct from 'object'
    or jsonb_typeof(backup -> 'accounts') is distinct from 'array'
    or jsonb_typeof(backup -> 'categories') is distinct from 'array'
    or jsonb_typeof(backup -> 'transactions') is distinct from 'array' then
    raise exception 'This is not a complete backup' using errcode = '22023';
  end if;

  delete from public.transactions where user_id = caller;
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

  insert into public.transactions
    (id, user_id, type, amount_cents, date, title, note, category_id,
     account_id, to_account_id, source, created_at)
  select id, caller, type, amount_cents, date, title, note, category_id,
    account_id, to_account_id, source, created_at
  from jsonb_to_recordset(backup -> 'transactions') as saved (
    id uuid, type text, amount_cents bigint, date date, title text, note text,
    category_id uuid, account_id uuid, to_account_id uuid, source text,
    created_at timestamptz
  );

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

revoke execute on function public.restore_backup(jsonb) from public, anon;
grant execute on function public.restore_backup(jsonb) to authenticated;
