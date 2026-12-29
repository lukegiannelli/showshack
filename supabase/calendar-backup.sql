-- The Show Shack · calendar link + weekly backup. Applied 2026-12-29.

-- 1. Calendar link: one secret link per signed-in person (You -> More -> Shows in your calendar). The "calendar" Edge
--    Function looks the token up and answers with that person's starred shows. Turning it off deletes the row, so the
--    old link stops working.
create table if not exists public.calendar_links (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  token uuid not null unique default gen_random_uuid(),
  created_at timestamptz not null default now()
);
alter table public.calendar_links enable row level security;
create policy "own calendar link: read" on public.calendar_links for select to authenticated using (user_id = (select auth.uid()));
create policy "own calendar link: add" on public.calendar_links for insert to authenticated with check (user_id = (select auth.uid()));
create policy "own calendar link: remove" on public.calendar_links for delete to authenticated using (user_id = (select auth.uid()));
revoke all on public.calendar_links from anon, authenticated;
grant select, delete on public.calendar_links to authenticated;
grant insert (user_id) on public.calendar_links to authenticated;   -- nobody picks their own token

-- 2. Weekly backup: every public table except app_secrets, plus the account list (id, email, created). The "backup" Edge
--    Function saves it to the private "backups" bucket (no policies = only the server can read it), reads the file back and
--    runs backup_restore_test on it.
insert into storage.buckets (id, name, public) values ('backups', 'backups', false) on conflict (id) do nothing;

create or replace function public.backup_dump() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t text; rows jsonb; tables jsonb := '{}';
begin
  for t in select c.relname from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid = c.relnamespace
           where n.nspname = 'public' and c.relkind = 'r' and c.relname <> 'app_secrets' order by 1 loop
    execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]'') from public.%I x', t) into rows;
    tables := tables || jsonb_build_object(t, rows);
  end loop;
  return jsonb_build_object('at', now(), 'tables', tables,
    'accounts', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'email', email, 'created_at', created_at)), '[]') from auth.users));
end $$;

-- Puts a backup into empty throwaway copies of the tables (never the real ones) and compares every row with the file.
-- Answers {tables, rows, bad: [tables that didn't come back the same]}.
create or replace function public.backup_restore_test(d jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t text; want jsonb; n int; miss int; total int := 0; tabs int := 0; bad text[] := '{}';
begin
  for t, want in select * from jsonb_each(d->'tables') loop
    execute format('create temp table shack_rt (like public.%I including all) on commit drop', t);
    execute format('insert into pg_temp.shack_rt select * from jsonb_populate_recordset(null::public.%I, $1)', t) using want;
    execute 'select count(*) from pg_temp.shack_rt' into n;
    execute 'select count(*) from (select value from jsonb_array_elements($1) except all select to_jsonb(r) from pg_temp.shack_rt r) z' into miss using want;
    if n <> jsonb_array_length(want) or miss > 0 then bad := bad || t; end if;
    total := total + n; tabs := tabs + 1;
    drop table pg_temp.shack_rt;
  end loop;
  return jsonb_build_object('tables', tabs, 'rows', total, 'bad', to_jsonb(bad));
end $$;
revoke all on function public.backup_dump(), public.backup_restore_test(jsonb) from public, anon, authenticated;
grant execute on function public.backup_dump(), public.backup_restore_test(jsonb) to service_role;

-- Mondays 3:23 AM Pacific (2:23 in winter)
select cron.schedule('show-shack-backup', '23 10 * * 1', $$
  select net.http_post(
    url := 'https://tdahsfxcfsgalfqhsnal.supabase.co/functions/v1/backup',
    headers := jsonb_build_object('Content-Type','application/json','x-cron-token',(select value from public.app_secrets where key='cron_token')),
    body := '{}'::jsonb, timeout_milliseconds := 60000)
$$);
