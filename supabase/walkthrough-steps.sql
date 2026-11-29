-- The Show Shack · let the private feature counts accept the new welcome walkthrough steps (onboard.js, Dec 2026).
-- The walkthrough grew from 6 to 8 slides. Four step names are new: ob_4_range (max drive), ob_5_crew (carpool),
-- ob_6_ride (getting home), ob_7_haul (food & budget). count_feature() ignores names it doesn't know, so without this
-- those four steps never show up under You → Owner: review.
-- Same function as before (copied from the live database), with only the four names added to the list.
-- Safe to run any time, before or after the new walkthrough ships. Run once in the Supabase SQL editor.
create or replace function public.count_feature(p_feature text)
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
begin
  if p_feature !~ '^[a-z_0-9]{2,30}$' then return; end if;
  if p_feature not in ('tab_shows','tab_map','tab_venues','tab_saved','tab_plan','tab_you','share','share_night','flyer_open','flyer_add',
    'signin','reminders_on','music_match','ears_tap','tonight_tap','star','stamp','search_none','add_missing','night_send','follow','friend_add',
    'ob_1_welcome','ob_2_artists','ob_3_start','ob_4_name','ob_5_code','ob_6_done','ob_skip','ob_claim_nudge',
    'ob_4_range','ob_5_crew','ob_6_ride','ob_7_haul') then return; end if;
  insert into public.feature_counts(day, feature, n) values ((now() at time zone 'America/Los_Angeles')::date, p_feature, 1)
  on conflict (day, feature) do update set n = public.feature_counts.n + 1;
end $function$;
