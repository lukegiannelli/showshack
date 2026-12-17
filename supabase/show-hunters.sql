-- Show hunters: only people on Luke's list can add shows (flyer shows + flyer pictures). NOT APPLIED YET.
-- Luke's call (Dec 2026): "let me add people to a list if they want to be a show hunter".
-- Run once in the Supabase SQL editor (project "The Show Shack"). Safe to run before or after the app update:
-- the app falls back to the old behavior until my_hunter_status() exists, and this file is what actually enforces it.
--
-- show_hunters       who may add shows. Admins (app_admins) always may. No direct access: functions only.
-- hunter_requests    "Ask to be a show hunter" from signed-in people, one per person. Functions only.
-- is_show_hunter()   true for a hunter or an admin. Used by the insert rules below.
-- my_hunter_status() 'hunter' | 'asked' | 'no' for the signed-in person (the app hides "Add a flyer" unless 'hunter').
-- ask_to_hunt(note)  sends a request (a short note, optional).
-- admin_hunters()    admins only: hunters and requests, with name (profiles) and sign-in email so Luke knows who's who.
-- admin_set_hunter(user, on) / admin_add_hunter_by_email(email)   admins only.
-- Server rules changed: community_shows "add own show" and storage "flyers own add" now also need is_show_hunter().
-- Shows already added by people who aren't hunters stay up; hide any from You -> Owner like before.

create table if not exists public.show_hunters (
  user_id   uuid primary key references auth.users(id) on delete cascade,
  added_at  timestamptz not null default now()
);
alter table public.show_hunters enable row level security;   -- no policies on purpose: functions only

create table if not exists public.hunter_requests (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  note       text check (note is null or char_length(note) <= 200),
  created_at timestamptz not null default now()
);
alter table public.hunter_requests enable row level security;

create or replace function public.is_show_hunter() returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and (public.is_admin() or exists (select 1 from public.show_hunters where user_id = auth.uid()))
$$;

create or replace function public.my_hunter_status() returns text
language sql stable security definer set search_path = '' as $$
  select case when auth.uid() is null then 'no'
              when public.is_show_hunter() then 'hunter'
              when exists (select 1 from public.hunter_requests where user_id = auth.uid()) then 'asked'
              else 'no' end
$$;

create or replace function public.ask_to_hunt(p_note text default null) returns text
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  if public.is_show_hunter() then return 'hunter'; end if;
  insert into public.hunter_requests (user_id, note) values (auth.uid(), nullif(left(trim(coalesce(p_note, '')), 200), ''))
  on conflict (user_id) do nothing;
  return 'asked';
end $$;

create or replace function public.admin_hunters() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  return jsonb_build_object(
    'hunters', coalesce((select jsonb_agg(jsonb_build_object('user_id', h.user_id, 'name', p.name, 'email', u.email, 'since', h.added_at) order by h.added_at)
                         from public.show_hunters h join auth.users u on u.id = h.user_id left join public.profiles p on p.user_id = h.user_id), '[]'::jsonb),
    'requests', coalesce((select jsonb_agg(jsonb_build_object('user_id', r.user_id, 'name', p.name, 'email', u.email, 'note', r.note, 'at', r.created_at) order by r.created_at)
                          from public.hunter_requests r join auth.users u on u.id = r.user_id left join public.profiles p on p.user_id = r.user_id), '[]'::jsonb));
end $$;

create or replace function public.admin_set_hunter(p_user uuid, p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  if p_on then
    insert into public.show_hunters (user_id) values (p_user) on conflict (user_id) do nothing;
  else
    delete from public.show_hunters where user_id = p_user;
  end if;
  delete from public.hunter_requests where user_id = p_user;   -- answered either way
end $$;

create or replace function public.admin_add_hunter_by_email(p_email text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  select id into v from auth.users where lower(email) = lower(trim(p_email)) limit 1;
  if v is null then return false; end if;   -- they need to sign in to the Shack once first
  perform public.admin_set_hunter(v, true);
  return true;
end $$;

revoke all on function public.is_show_hunter(), public.my_hunter_status(), public.ask_to_hunt(text), public.admin_hunters(),
  public.admin_set_hunter(uuid, boolean), public.admin_add_hunter_by_email(text) from public, anon;
grant execute on function public.is_show_hunter(), public.my_hunter_status(), public.ask_to_hunt(text), public.admin_hunters(),
  public.admin_set_hunter(uuid, boolean), public.admin_add_hunter_by_email(text) to authenticated;

-- enforce on the server, not only in the app
drop policy if exists "add own show" on public.community_shows;
create policy "add own show" on public.community_shows for insert to authenticated
  with check ((select auth.uid()) = submitted_by and status = 'live' and (select public.is_show_hunter()));

drop policy if exists "flyers own add" on storage.objects;
create policy "flyers own add" on storage.objects for insert to authenticated
  with check (bucket_id = 'flyers' and (storage.foldername(name))[1] = (select auth.uid())::text
              and public.my_flyer_count() < 40 and (select public.is_show_hunter()));
