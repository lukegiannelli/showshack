-- The Show Shack · cuts to stay centered on finding shows (Dec 2026, Luke's call).
-- Cut from the app: friends + friend codes, the friends feed and "going together" on show cards, the leaderboard,
-- public venue ratings, price-drop pings / notes / the Home "Price dropped" row, and "leave now" pings.
-- Nothing is dropped or deleted: the tables (profiles, friends, venue_ratings, push_log, ...) and functions
-- (leaderboard, venue_scores, add_friend, ...) stay as they are, just unused, so any of it can come back.
-- The one server change: the hourly leave-now job is switched off. The reminders Edge Function was redeployed
-- without the price-drop and friends parts (supabase/functions/reminders).
select cron.unschedule('show-shack-leave-now');
-- To undo: run supabase/leave-now.sql again (it re-creates the schedule) and restore the old app files from git.
