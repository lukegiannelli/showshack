-- The Show Shack · reports without signing in. Applied 2026-12-10.
-- Until now "Something wrong with this listing?" and "Know a show that's missing?" needed an account, and 0 reports
-- ever came in. report_listing() lets anyone send one. Nobody can read reports through the API except the admin
-- (admin_review(), unchanged), so a report can't be used to post anything other people see.
-- Spam limits (all checked in the database, so a modified app can't skip them):
--   * 5 a day per phone (a random id the app keeps in local storage) and 10 a day per signed-in account
--   * 100 a day from everyone not signed in, combined: a flood fills this cap and then stops, it can't grow the table
--   * text max 300 characters, link must start with http(s)
-- The weekly audit treats every report as untrusted text and only acts on what an official page confirms.
alter table public.missing_reports alter column user_id drop not null;
alter table public.missing_reports add column if not exists device text check (device is null or device ~ '^[a-z0-9]{12,40}$');

create or replace function public.report_listing(p_kind text, p_what text, p_link text default null, p_show_id text default null, p_device text default null)
returns void language plpgsql security definer set search_path to '' as $$
declare uid uuid := auth.uid(); n int;
begin
  if p_kind not in ('missing','wrong') then raise exception 'bad kind'; end if;
  p_what := btrim(coalesce(p_what,''));
  if char_length(p_what) < 3 or char_length(p_what) > 300 then raise exception 'bad text'; end if;
  if p_link is not null and (p_link !~ '^https?://' or char_length(p_link) > 300) then p_link := null; end if;
  if p_show_id is not null and char_length(p_show_id) > 120 then p_show_id := left(p_show_id, 120); end if;
  if uid is null then
    if p_device is null or p_device !~ '^[a-z0-9]{12,40}$' then raise exception 'bad device'; end if;
    select count(*) into n from public.missing_reports where device = p_device and created_at > now() - interval '1 day';
    if n >= 5 then raise exception 'cap: 5 a day'; end if;
    select count(*) into n from public.missing_reports where user_id is null and created_at > now() - interval '1 day';
    if n >= 100 then raise exception 'cap: busy'; end if;
  end if;
  -- signed-in people keep the existing 10-a-day cap (missing_caps trigger counts by user_id)
  insert into public.missing_reports (user_id, what, link, kind, show_id, device)
    values (uid, p_what, p_link, p_kind, p_show_id, case when uid is null then p_device end);
end $$;
revoke all on function public.report_listing(text, text, text, text, text) from public;
grant execute on function public.report_listing(text, text, text, text, text) to anon, authenticated;

-- the old per-user cap trigger: skip rows with no user (the function above caps those)
create or replace function public.missing_caps() returns trigger
language plpgsql security definer set search_path to '' as $$
declare n int; begin
  if new.user_id is null then return new; end if;
  select count(*) into n from public.missing_reports where user_id = new.user_id and created_at > now() - interval '1 day';
  if n >= 10 then raise exception 'cap: 10 a day'; end if; return new; end $$;
