-- Run against your own Supabase project. Private journals and practice data
-- remain in device storage; this table holds account/reminder preferences only.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  notifications_enabled boolean not null default false,
  push_token text
);

alter table public.profiles enable row level security;
revoke all on table public.profiles from anon, authenticated;
grant select on table public.profiles to authenticated;
grant update (notifications_enabled, push_token) on public.profiles to authenticated;

drop policy if exists "Users read their own profile" on public.profiles;
create policy "Users read their own profile" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
drop policy if exists "Users update their own profile" on public.profiles;
create policy "Users update their own profile" on public.profiles
  for update to authenticated using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create or replace function public.create_user_profile()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end;
$$;
revoke all on function public.create_user_profile() from public, anon, authenticated;
drop trigger if exists create_profile_after_signup on auth.users;
create trigger create_profile_after_signup after insert on auth.users
  for each row execute function public.create_user_profile();
insert into public.profiles (id) select id from auth.users on conflict (id) do nothing;
