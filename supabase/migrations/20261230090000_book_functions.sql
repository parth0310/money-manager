-- Changes that touch several rows, so they must succeed or fail as a whole.
-- All of them run with the caller's own rights: the privacy rules still apply.

-- Moves every entry of one category to another and removes the empty one.
-- Repeating it after a lost answer is harmless.
create function public.merge_category(from_id uuid, into_id uuid)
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
  delete from public.categories where id = from_id;
end;
$$;

-- Saves the order in which the ids are listed.
create function public.order_accounts(ids uuid[])
returns void
language sql
security invoker
set search_path = ''
as $$
  update public.accounts
  set sort_order = listed.place::integer
  from unnest(ids) with ordinality as listed (id, place)
  where accounts.id = listed.id;
$$;

create function public.order_categories(ids uuid[])
returns void
language sql
security invoker
set search_path = ''
as $$
  update public.categories
  set sort_order = listed.place::integer
  from unnest(ids) with ordinality as listed (id, place)
  where categories.id = listed.id;
$$;

revoke execute on function public.merge_category(uuid, uuid) from public, anon;
revoke execute on function public.order_accounts(uuid[]) from public, anon;
revoke execute on function public.order_categories(uuid[]) from public, anon;
grant execute on function public.merge_category(uuid, uuid) to authenticated;
grant execute on function public.order_accounts(uuid[]) to authenticated;
grant execute on function public.order_categories(uuid[]) to authenticated;

-- Not part of the public API, so the app cannot call anything in here.
create schema private;
revoke all on schema private from public, anon, authenticated;

create function private.remove_old_deleted_entries()
returns void
language sql
set search_path = ''
as $$
  delete from public.transactions where deleted_at < now() - interval '30 days';
$$;

revoke execute on function private.remove_old_deleted_entries() from public, anon, authenticated;
