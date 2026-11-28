-- The Show Shack · claim a seat on live night links (#21). Applied to the live project as migration "live_night_seats".
-- Builds on rsvps.sql ("I'm in" with a first name + a random token on the phone; no sign-in).
--
-- live_night_rsvps.ride: which car this person is riding in, as the car's key from the plan
--   (plan.r[].k, or 'n:' + the lowercased driver name for older cars without a key). null = not riding with anyone yet.
-- claim_seat(p_id, p_token, p_name, p_ride): say you're in AND pick a car (or null = "getting there myself").
--   Locks the night row first, so two people grabbing the last seat at once are decided one after the other:
--   the second one gets 'car full'. Seats come from the plan (clamped 1-7), riders from this table.
-- get_live_rsvps(p_id): now also returns ride, so the card can show who's in which car and seats left.
-- A car that's removed or renamed (older cars only; new cars keep their key through a rename) leaves its riders
-- pointing at a key that's no longer in the plan: the app shows them as "pick a ride again" and the seat count
-- only counts cars that exist.

alter table public.live_night_rsvps add column if not exists ride text
  constraint live_night_rsvps_ride_check check (ride is null or char_length(ride) between 1 and 40);

-- the key the app uses for a car in plan.r
create or replace function public.live_ride_key(e jsonb) returns text language sql immutable set search_path to '' as $$
  select case when coalesce(btrim(e->>'n'),'') = '' then null
              when e->>'k' ~ '^[a-z0-9]{4,8}$' then e->>'k'
              else 'n:' || lower(btrim(e->>'n')) end $$;

drop function if exists public.get_live_rsvps(text);
create function public.get_live_rsvps(p_id text)
 returns table(name text, created_at timestamptz, ride text)
 language sql stable security definer set search_path to '' as $$
  select r.name, r.created_at, r.ride from public.live_night_rsvps r where r.night_id = p_id order by r.created_at limit 40 $$;
grant execute on function public.get_live_rsvps(text) to anon, authenticated;

create or replace function public.claim_seat(p_id text, p_token text, p_name text, p_ride text)
 returns table(name text, created_at timestamptz, ride text)
 language plpgsql security definer set search_path to '' as $$
declare nm text := left(btrim(regexp_replace(coalesce(p_name, ''), '[<>]', '', 'g')), 30);
        pl jsonb; seats int; taken int;
begin
  -- one claim at a time per night: this row lock is what settles "two friends, one seat"
  select l.plan into pl from public.live_nights l where l.id = p_id for update;
  if pl is null then raise exception 'night not found'; end if;
  if char_length(coalesce(p_token, '')) not between 16 and 40 then raise exception 'bad token'; end if;
  if nm = '' then raise exception 'name needed'; end if;
  if (select count(*) from public.live_night_rsvps r where r.night_id = p_id and r.token <> p_token) >= 40 then
    raise exception 'cap: night is full'; end if;
  if p_ride is not null then
    select least(7, greatest(1, case when jsonb_typeof(e->'s') = 'number' then round((e->>'s')::numeric)::int else 3 end)) into seats
      from jsonb_array_elements(case when jsonb_typeof(pl->'r') = 'array' then pl->'r' else '[]'::jsonb end) e
      where public.live_ride_key(e) = p_ride limit 1;
    if seats is null then raise exception 'no such car'; end if;
    select count(*) into taken from public.live_night_rsvps r where r.night_id = p_id and r.ride = p_ride and r.token <> p_token;
    if taken >= seats then raise exception 'car full'; end if;
  end if;
  insert into public.live_night_rsvps as r (night_id, token, name, ride) values (p_id, p_token, nm, p_ride)
    on conflict (night_id, token) do update set name = excluded.name, ride = excluded.ride;
  return query select r.name, r.created_at, r.ride from public.live_night_rsvps r where r.night_id = p_id order by r.created_at limit 40;
end $$;
revoke all on function public.claim_seat(text, text, text, text) from public;
grant execute on function public.claim_seat(text, text, text, text) to anon, authenticated;
revoke all on function public.live_ride_key(jsonb) from public, anon, authenticated;
