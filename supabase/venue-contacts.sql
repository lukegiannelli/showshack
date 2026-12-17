-- Venue contact book for the owner panel (You -> Owner). Applied 2026-12-17 on Luke's ask ("make a contact book with
-- names for all the venues and add it to my owners page"). Kept here as a record; the contacts themselves live only in
-- Supabase, never in this public repo.
-- venue_contacts  one row per public business contact a venue lists on its own site (booking, press, general...).
--                 Admins only: read, add, edit, delete. Nobody else can see a row, signed in or not.
--   status       where outreach stands: not contacted | emailed | replied | feed received | no reply

create table if not exists public.venue_contacts (
  id          uuid primary key default gen_random_uuid(),
  venue       text not null,
  role        text not null default 'general',
  name        text,
  email       text,
  phone       text,
  form_url    text,
  source_url  text,
  checked_on  date not null default current_date,
  note        text,
  status      text not null default 'not contacted'
              check (status in ('not contacted', 'emailed', 'replied', 'feed received', 'no reply')),
  created_at  timestamptz not null default now()
);
create index if not exists venue_contacts_venue on public.venue_contacts (venue);
alter table public.venue_contacts enable row level security;
revoke all on public.venue_contacts from anon;
drop policy if exists "admins only" on public.venue_contacts;
create policy "admins only" on public.venue_contacts for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
