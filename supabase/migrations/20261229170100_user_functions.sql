-- Finishes the first sign-in: creates the caller's settings, starter accounts
-- and starter categories. Calling it again changes nothing.
-- It runs with the caller's own rights, so the privacy rules still apply.
create function public.set_up_user(display_name text)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  insert into public.settings (display_name)
  values (btrim(set_up_user.display_name))
  on conflict (user_id) do nothing;

  if not found then
    return;
  end if;

  insert into public.accounts (name, type, sort_order)
  values ('Cash', 'cash', 1), ('Bank', 'bank', 2), ('Card', 'card', 3);

  insert into public.categories (kind, name, icon, sort_order)
  values
    ('expense', 'Rent', 'home', 1),
    ('expense', 'Groceries', 'basket', 2),
    ('expense', 'Food out', 'food', 3),
    ('expense', 'Health insurance', 'health', 4),
    ('expense', 'Gym', 'gym', 5),
    ('expense', 'Haircut', 'scissors', 6),
    ('expense', 'Mobile plan', 'phone', 7),
    ('expense', 'WiFi', 'wifi', 8),
    ('expense', 'Subscriptions', 'repeat', 9),
    ('expense', 'Shopping', 'bag', 10),
    ('expense', 'Activities', 'ticket', 11),
    ('expense', 'Other', 'other', 12),
    ('income', 'Salary', 'money', 1),
    ('income', 'Refund', 'refund', 2),
    ('income', 'Gift', 'gift', 3),
    ('income', 'Other', 'other', 4);
end;
$$;

revoke execute on function public.set_up_user(text) from public, anon;
grant execute on function public.set_up_user(text) to authenticated;

-- Permanently deletes the caller and all their data. It needs the owner's
-- rights to remove the sign-in itself, so it takes no input, only ever touches
-- the caller, and works only within 5 minutes of entering the password.
create function public.delete_my_user()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
  password_entered_at double precision;
begin
  if caller is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;

  select max((method ->> 'timestamp')::double precision)
  into password_entered_at
  from jsonb_array_elements(coalesce((select auth.jwt()) -> 'amr', '[]'::jsonb)) as method
  where method ->> 'method' = 'password';

  if password_entered_at is null
    or password_entered_at < extract(epoch from now()) - 300 then
    raise exception 'Enter your password again first' using errcode = '42501';
  end if;

  delete from auth.users where id = caller;
end;
$$;

revoke execute on function public.delete_my_user() from public, anon;
grant execute on function public.delete_my_user() to authenticated;
