-- ============================================================
-- ADMIN SUPPORT WORKFLOW — roles, helper, and RLS policies
-- ============================================================
--
-- Run this AFTER schema.sql. It is idempotent and safe to re-run.
--
-- What it adds:
--   1. profiles.role  — 'user' (default) | 'admin'
--   2. public.is_admin(uid) — SECURITY DEFINER helper used inside RLS so
--      policies can ask "is the caller an admin?" without recursing through
--      profiles' own RLS.
--   3. Permissive admin policies on support_tickets (and profiles) that are
--      OR'd with the existing per-user policies — admins see and update every
--      ticket; regular users are unaffected.
--
-- To promote yourself to admin after running this (replace the email):
--   update public.profiles
--   set role = 'admin'
--   where id = (select id from auth.users where email = 'you@example.com');
-- ============================================================

-- 1. Role column ------------------------------------------------------------
alter table public.profiles
  add column if not exists role text not null default 'user';

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'profiles_role_check'
  ) then
    alter table public.profiles
      add constraint profiles_role_check check (role in ('user', 'admin'));
  end if;
end $$;

-- 2. is_admin() helper ------------------------------------------------------
-- SECURITY DEFINER: runs as the function owner, so reading profiles here does
-- NOT re-trigger profiles' RLS (prevents infinite recursion). STABLE so the
-- planner can cache it within a statement. `set search_path` hardens it
-- against search_path hijacking.
create or replace function public.is_admin(uid uuid default auth.uid())
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = uid
      and p.role = 'admin'
  );
$$;

-- Only authenticated callers may invoke it; never anon/public.
revoke all on function public.is_admin(uuid) from public, anon;
grant execute on function public.is_admin(uuid) to authenticated;

-- 3. Admin RLS policies -----------------------------------------------------
-- Permissive policies are combined with OR, so these run ALONGSIDE the
-- existing "Users can ... own tickets" policies from schema.sql.

-- Admins can read every ticket.
drop policy if exists "Admins can view all tickets" on public.support_tickets;
create policy "Admins can view all tickets"
  on public.support_tickets
  for select
  to authenticated
  using (public.is_admin());

-- Admins can change the status (or anything) on any ticket.
drop policy if exists "Admins can update all tickets" on public.support_tickets;
create policy "Admins can update all tickets"
  on public.support_tickets
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Admins can read every profile (so the dashboard can resolve who filed a
-- ticket). Regular users keep their existing "view own profile" policy.
drop policy if exists "Admins can view all profiles" on public.profiles;
create policy "Admins can view all profiles"
  on public.profiles
  for select
  to authenticated
  using (public.is_admin());

-- 4. Keep updated_at honest on status changes -------------------------------
-- The server action sets updated_at explicitly, but this trigger guarantees it
-- even for direct SQL / dashboard edits.
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_support_tickets_updated_at on public.support_tickets;
create trigger set_support_tickets_updated_at
  before update on public.support_tickets
  for each row execute procedure public.touch_updated_at();
