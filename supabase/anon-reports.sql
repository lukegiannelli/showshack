-- The Show Shack · reports without signing in (applied to the live project as migration "anon_reports").
-- report_listing(): "Something wrong with this listing?" and the one-tap "Link broken?" on show cards, plus missing-show
-- reports. Signed in: the usual 10 a day per person (trigger missing_caps). Signed out: needs a random device code
-- (changes daily on the phone, you.js), max 5 a day per code and 100 a day for all signed-out reports together.
-- Lands in missing_reports (kind 'missing' | 'wrong'), which the owner sees in You -> Owner: review.
CREATE OR REPLACE FUNCTION public.report_listing(p_kind text, p_what text, p_link text DEFAULT NULL::text, p_show_id text DEFAULT NULL::text, p_device text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  insert into public.missing_reports (user_id, what, link, kind, show_id, device)
    values (uid, p_what, p_link, p_kind, p_show_id, case when uid is null then p_device end);
end $function$;
grant execute on function public.report_listing(text, text, text, text, text) to anon, authenticated;
