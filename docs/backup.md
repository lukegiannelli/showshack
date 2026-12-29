# Weekly backup

**What:** every Monday around 3 AM, the whole database is saved as one file in the private `backups` folder in Supabase
(Storage). The job then reads the file back, rebuilds every table from it in a throwaway copy, and compares every row. It
keeps about 5 weeks. First run, 2026-12-29: 23 tables, 672 rows, all matched.

**Not in it:** the secret keys (`app_secrets`), stamp photos, flyer pictures and Hivemind808 papers.

**The weak spot:** it lives in the same Supabase project as the database. It saves us from a bad edit or a deleted table,
not from losing the whole project. For that, now and then: Supabase → Storage → backups → download the newest file and keep
it somewhere private. It has people's emails in it, so never in this repo, which is public.

**If it fails:** it shows with the error reports under You → Owner.

**To get data back:** ask Claude to "restore <table> from the backup". One table, by hand (the file is JSON, zipped):

```sql
insert into public.passports select * from jsonb_populate_recordset(null::public.passports, '<the "passports" list>')
on conflict do nothing;
```

People's sign-ins have to exist first: the file's `accounts` list has each id and email.

Code: `supabase/calendar-backup.sql`, `supabase/functions/backup`.
