-- Maryos POS: Supabase Auth profile setup
-- Run once in the Supabase SQL Editor after public.users has been created.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.users
    where id = (select auth.uid())
      and role = 'administrador'
      and is_active = true
  );
$$;

revoke all on function private.is_admin() from public;
grant execute on function private.is_admin() to authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.users (id, email, full_name, role, permissions, is_active)
  values (
    new.id,
    new.email,
    coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), split_part(new.email, '@', 1)),
    'general',
    '{}'::jsonb,
    true
  )
  on conflict (id) do update set email = excluded.email;

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Create profiles for Auth users that existed before the trigger.
insert into public.users (id, email, full_name, role, permissions, is_active)
select
  id,
  email,
  coalesce(nullif(raw_user_meta_data ->> 'full_name', ''), split_part(email, '@', 1)),
  'general',
  '{}'::jsonb,
  true
from auth.users
on conflict (id) do update set email = excluded.email;

grant usage on schema public to authenticated;
grant select, update on table public.users to authenticated;
alter table public.users enable row level security;

drop policy if exists "users_read_own" on public.users;
drop policy if exists "users_admin_all" on public.users;
drop policy if exists "users_select_self_or_admin" on public.users;
drop policy if exists "users_update_admin" on public.users;

create policy "users_select_self_or_admin"
  on public.users
  for select
  to authenticated
  using ((select auth.uid()) = id or (select private.is_admin()));

create policy "users_update_admin"
  on public.users
  for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

-- Run this once after replacing the email with the first administrator email.
-- update public.users set role = 'administrador' where email = 'admin@example.com';
