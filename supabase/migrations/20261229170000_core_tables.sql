-- Core tables. Every row belongs to exactly one user.
-- Money is stored as whole cents. Entry dates have no time zone.

create function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke execute on function public.touch_updated_at() from public, anon, authenticated;

create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  type text not null check (type in ('cash', 'bank', 'card', 'savings', 'other')),
  -- Negative when money is owed, for example on a card.
  starting_balance_cents bigint not null default 0
    check (starting_balance_cents between -1000000000 and 1000000000),
  sort_order integer not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Lets other tables check that an account belongs to the same user.
  unique (id, user_id)
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  kind text not null check (kind in ('expense', 'income')),
  icon text not null default 'other' check (icon ~ '^[a-z]{1,20}$'),
  color text not null default 'teal' check (color ~ '^[a-z]{1,20}$'),
  sort_order integer not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Lets an entry check that its category has the same user and kind.
  unique (id, user_id, kind)
);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  type text not null check (type in ('expense', 'income', 'transfer')),
  -- Always positive. The type decides the direction.
  amount_cents bigint not null check (amount_cents between 1 and 1000000000),
  date date not null check (date between '1900-01-01' and '2200-12-31'),
  title text not null default '' check (char_length(title) <= 80),
  note text not null default '' check (char_length(note) <= 500),
  category_id uuid,
  account_id uuid not null,
  to_account_id uuid,
  source text not null default 'manual' check (source in ('manual', 'splitwise', 'recurring')),
  -- Set when the entry is deleted, so that deleting can be undone.
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint transactions_shape check (
    case type
      when 'transfer' then
        category_id is null and to_account_id is not null and to_account_id <> account_id
      else
        category_id is not null and to_account_id is null
    end
  ),
  -- The user is part of each link, so nobody can use another person's rows.
  constraint transactions_account foreign key (account_id, user_id)
    references public.accounts (id, user_id),
  constraint transactions_to_account foreign key (to_account_id, user_id)
    references public.accounts (id, user_id),
  constraint transactions_category foreign key (category_id, user_id, type)
    references public.categories (id, user_id, kind)
);

-- One row per user. It exists once the first sign-in is finished.
create table public.settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique default auth.uid() references auth.users (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 40),
  month_start_day smallint not null default 1 check (month_start_day between 1 and 31),
  theme text not null default 'light' check (theme in ('light', 'dark', 'system')),
  last_account_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint settings_last_account foreign key (last_account_id, user_id)
    references public.accounts (id, user_id) on delete set null (last_account_id)
);

create index accounts_user on public.accounts (user_id, sort_order);
create index categories_user on public.categories (user_id, kind, sort_order);
create index transactions_user_date on public.transactions (user_id, date desc)
  where deleted_at is null;
create index transactions_account on public.transactions (account_id, user_id);
create index transactions_to_account on public.transactions (to_account_id, user_id)
  where to_account_id is not null;
create index transactions_category on public.transactions (category_id, user_id, type)
  where category_id is not null;
create index settings_last_account on public.settings (last_account_id, user_id)
  where last_account_id is not null;

create trigger touch_updated_at before update on public.accounts
  for each row execute function public.touch_updated_at();
create trigger touch_updated_at before update on public.categories
  for each row execute function public.touch_updated_at();
create trigger touch_updated_at before update on public.transactions
  for each row execute function public.touch_updated_at();
create trigger touch_updated_at before update on public.settings
  for each row execute function public.touch_updated_at();

-- Privacy: nobody gets access by default. Signed-in users reach only their own rows.
alter table public.accounts enable row level security;
alter table public.categories enable row level security;
alter table public.transactions enable row level security;
alter table public.settings enable row level security;

revoke all on public.accounts, public.categories, public.transactions, public.settings
  from public, anon, authenticated;
grant select, insert, update, delete
  on public.accounts, public.categories, public.transactions, public.settings
  to authenticated;

create policy "Users manage their own accounts" on public.accounts
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Users manage their own categories" on public.categories
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Users manage their own transactions" on public.transactions
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Users manage their own settings" on public.settings
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
