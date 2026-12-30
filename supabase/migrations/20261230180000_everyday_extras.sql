-- Repeating entries, budgets and bookmarks.

create table public.recurring_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  type text not null check (type in ('expense', 'income', 'transfer')),
  amount_cents bigint not null check (amount_cents between 1 and 1000000000),
  title text not null default '' check (char_length(title) <= 80),
  note text not null default '' check (char_length(note) <= 500),
  category_id uuid,
  account_id uuid not null,
  to_account_id uuid,
  frequency text not null check (frequency in ('weekly', 'monthly', 'yearly')),
  -- All dates are counted from here, so the 31st returns after a short month.
  start_date date not null check (start_date between '1900-01-01' and '2200-12-31'),
  next_date date not null check (next_date >= start_date and next_date <= '2202-12-31'),
  end_date date check (end_date between '1900-01-01' and '2200-12-31'),
  paused boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  constraint recurring_rules_shape check (
    case type
      when 'transfer' then
        category_id is null and to_account_id is not null and to_account_id <> account_id
      else
        category_id is not null and to_account_id is null
    end
  ),
  constraint recurring_rules_account foreign key (account_id, user_id)
    references public.accounts (id, user_id),
  constraint recurring_rules_to_account foreign key (to_account_id, user_id)
    references public.accounts (id, user_id),
  constraint recurring_rules_category foreign key (category_id, user_id, type)
    references public.categories (id, user_id, kind)
);

-- A template for new entries. It has no date.
create table public.bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  type text not null check (type in ('expense', 'income', 'transfer')),
  amount_cents bigint not null check (amount_cents between 1 and 1000000000),
  title text not null default '' check (char_length(title) <= 80),
  note text not null default '' check (char_length(note) <= 500),
  category_id uuid,
  account_id uuid not null,
  to_account_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint bookmarks_shape check (
    case type
      when 'transfer' then
        category_id is null and to_account_id is not null and to_account_id <> account_id
      else
        category_id is not null and to_account_id is null
    end
  ),
  constraint bookmarks_account foreign key (account_id, user_id)
    references public.accounts (id, user_id),
  constraint bookmarks_to_account foreign key (to_account_id, user_id)
    references public.accounts (id, user_id),
  constraint bookmarks_category foreign key (category_id, user_id, type)
    references public.categories (id, user_id, kind)
);

-- A limit is valid from its month until a later row replaces it.
create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  category_id uuid not null,
  -- Only expense categories can have a budget.
  kind text not null default 'expense' check (kind = 'expense'),
  -- The first day of the month that gives the period its name.
  month date not null check (
    extract(day from month) = 1 and month between '1900-01-01' and '2200-12-31'
  ),
  -- Empty means: no limit any more from this month on.
  limit_cents bigint check (limit_cents between 1 and 1000000000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, category_id, month),
  constraint budgets_category foreign key (category_id, user_id, kind)
    references public.categories (id, user_id, kind)
);

create index recurring_rules_user on public.recurring_rules (user_id);
create index recurring_rules_due on public.recurring_rules (next_date) where not paused;
create index recurring_rules_account on public.recurring_rules (account_id, user_id);
create index recurring_rules_to_account on public.recurring_rules (to_account_id, user_id);
create index recurring_rules_category on public.recurring_rules (category_id, user_id, type);
create index bookmarks_user on public.bookmarks (user_id);
create index bookmarks_account on public.bookmarks (account_id, user_id);
create index bookmarks_to_account on public.bookmarks (to_account_id, user_id);
create index bookmarks_category on public.bookmarks (category_id, user_id, type);
create index budgets_category on public.budgets (category_id, user_id, kind);

create trigger touch_updated_at before update on public.recurring_rules
  for each row execute function public.touch_updated_at();
create trigger touch_updated_at before update on public.bookmarks
  for each row execute function public.touch_updated_at();
create trigger touch_updated_at before update on public.budgets
  for each row execute function public.touch_updated_at();

alter table public.recurring_rules enable row level security;
alter table public.bookmarks enable row level security;
alter table public.budgets enable row level security;
revoke all on public.recurring_rules, public.bookmarks, public.budgets
  from public, anon, authenticated;
grant select, insert, update, delete
  on public.recurring_rules, public.bookmarks, public.budgets to authenticated;

create policy "Users manage their own repeating entries" on public.recurring_rules
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Users manage their own bookmarks" on public.bookmarks
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Users manage their own budgets" on public.budgets
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Which rule created an entry, and for which date. The date of the entry
-- itself can be changed later. There can never be two for the same date.
alter table public.transactions
  add column recurring_rule_id uuid,
  add column recurring_date date,
  add constraint transactions_recurring_rule foreign key (recurring_rule_id, user_id)
    references public.recurring_rules (id, user_id) on delete set null (recurring_rule_id);
create unique index transactions_once_per_date
  on public.transactions (recurring_rule_id, recurring_date)
  where recurring_rule_id is not null;

-- The first date of a rule after the given day. A month or year is always
-- counted from the start: 31 January, 28 February, 31 March.
create function public.next_occurrence(start_date date, frequency text, after date)
returns date
language plpgsql
immutable
set search_path = ''
as $$
declare
  months integer;
  result date;
begin
  if after < start_date then
    return start_date;
  end if;
  if frequency = 'weekly' then
    return start_date + ((after - start_date) / 7 + 1) * 7;
  end if;
  months := (extract(year from after) - extract(year from start_date))::integer * 12;
  if frequency = 'monthly' then
    months := months + (extract(month from after) - extract(month from start_date))::integer;
  end if;
  result := (start_date + make_interval(months => months))::date;
  if result <= after then
    months := months + case frequency when 'monthly' then 1 else 12 end;
    result := (start_date + make_interval(months => months))::date;
  end if;
  return result;
end;
$$;

-- Creates every entry that is due, including days that were missed. Running
-- it again changes nothing. A signed-in user reaches only their own rules.
-- The nightly job runs as the owner of the tables and reaches all of them.
create function public.add_due_entries()
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  today date := (now() at time zone 'Europe/Berlin')::date;
  rule public.recurring_rules;
  due date;
  added integer := 0;
  is_new integer;
begin
  for rule in
    select * from public.recurring_rules
    where not paused and next_date <= today
      and (end_date is null or next_date <= end_date)
    for update skip locked
  loop
    due := rule.next_date;
    while due <= today and (rule.end_date is null or due <= rule.end_date) loop
      insert into public.transactions
        (user_id, type, amount_cents, date, title, note, category_id, account_id,
         to_account_id, source, recurring_rule_id, recurring_date)
      values
        (rule.user_id, rule.type, rule.amount_cents, due, rule.title, rule.note,
         rule.category_id, rule.account_id, rule.to_account_id, 'recurring', rule.id, due)
      on conflict (recurring_rule_id, recurring_date) where recurring_rule_id is not null
      do nothing;
      get diagnostics is_new = row_count;
      added := added + is_new;
      due := public.next_occurrence(rule.start_date, rule.frequency, due);
    end loop;
    update public.recurring_rules set next_date = due where id = rule.id;
  end loop;
  return added;
end;
$$;

-- Merging also has to move everything else that uses the category.
create or replace function public.merge_category(from_id uuid, into_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  from_kind text;
  into_kind text;
begin
  select kind into into_kind from public.categories where id = into_id;
  if into_kind is null or from_id = into_id then
    raise exception 'Choose another category' using errcode = '23503';
  end if;

  select kind into from_kind from public.categories where id = from_id;
  if from_kind is null then
    return;
  end if;
  if from_kind <> into_kind then
    raise exception 'Both categories must be of the same kind' using errcode = '23514';
  end if;

  -- Includes deleted entries, so that they can still be restored.
  update public.transactions set category_id = into_id where category_id = from_id;
  update public.recurring_rules set category_id = into_id where category_id = from_id;
  update public.bookmarks set category_id = into_id where category_id = from_id;
  -- The remaining category keeps its own budget if it has one.
  if exists (select from public.budgets where category_id = into_id) then
    delete from public.budgets where category_id = from_id;
  else
    update public.budgets set category_id = into_id where category_id = from_id;
  end if;
  delete from public.categories where id = from_id;
end;
$$;

-- Version 2 of the backup adds the new tables. Version 1 can still be read.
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
  end;
  -- An incomplete file must never empty the account.
  if (backup ->> 'app') is distinct from 'pfennig'
    or version is null
    or jsonb_typeof(backup -> 'settings') is distinct from 'object'
    or jsonb_typeof(backup -> 'accounts') is distinct from 'array'
    or jsonb_typeof(backup -> 'categories') is distinct from 'array'
    or jsonb_typeof(backup -> 'transactions') is distinct from 'array'
    or (version = 2 and (
      jsonb_typeof(backup -> 'recurring_rules') is distinct from 'array'
      or jsonb_typeof(backup -> 'bookmarks') is distinct from 'array'
      or jsonb_typeof(backup -> 'budgets') is distinct from 'array'
    )) then
    raise exception 'This is not a complete backup' using errcode = '22023';
  end if;
  if version = 1 then
    backup := backup || '{"recurring_rules": [], "bookmarks": [], "budgets": []}'::jsonb;
  end if;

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

revoke execute on function public.next_occurrence(date, text, date) from public, anon;
revoke execute on function public.add_due_entries() from public, anon;
grant execute on function public.next_occurrence(date, text, date) to authenticated;
grant execute on function public.add_due_entries() to authenticated;
