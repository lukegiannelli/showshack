// The Show Shack · weekly backup (Supabase Edge Function, free plan). Called by pg_cron with the x-cron-token header.
// Saves the whole database (supabase/calendar-backup.sql: backup_dump) to the private "backups" bucket, reads the file back,
// test-restores it, and keeps about 5 weeks. A failure shows up with the error reports under You -> Owner.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const URL_ = Deno.env.get("SUPABASE_URL")!, KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, KEEP_DAYS = 35;
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } });
// plain text in and out, so big numbers aren't rounded on the way through
async function rpc(fn: string, body: string) {
  const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, { method: "POST", headers: { apikey: KEY, Authorization: "Bearer " + KEY, "Content-Type": "application/json" }, body });
  const t = await r.text(); if (!r.ok) throw new Error(`${fn} ${r.status}: ${t.slice(0, 200)}`); return t;
}

Deno.serve(async (req) => {
  const db = createClient(URL_, KEY, { auth: { persistSession: false } });
  const { data: sec } = await db.from("app_secrets").select("value").eq("key", "cron_token").maybeSingle();
  if (!sec?.value || req.headers.get("x-cron-token") !== sec.value) return json({ error: "not allowed" }, 403);
  try {
    const box = db.storage.from("backups"), name = `shack-${new Date().toISOString().slice(0, 10)}.json.gz`;
    const gz = await new Response(new Blob([await rpc("backup_dump", "{}")]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer();
    const up = await box.upload(name, gz, { contentType: "application/gzip", upsert: true }); if (up.error) throw up.error;
    const back = await box.download(name); if (back.error) throw back.error;
    const text = await new Response(back.data.stream().pipeThrough(new DecompressionStream("gzip"))).text();
    const test = JSON.parse(await rpc("backup_restore_test", `{"d":${text}}`));
    if (test.bad.length || !test.tables) throw new Error("restore test failed: " + test.bad.join(", "));
    // only after a good one: drop copies older than 5 weeks
    const { data: files } = await box.list("", { limit: 1000 });
    const cut = `shack-${new Date(Date.now() - KEEP_DAYS * 864e5).toISOString().slice(0, 10)}`;
    const old = (files || []).map((f) => f.name).filter((n) => n.startsWith("shack-") && n < cut);
    if (old.length) await box.remove(old);
    return json({ saved: name, bytes: gz.byteLength, ...test, removed: old.length });
  } catch (e: any) {
    const msg = "Weekly backup failed: " + String(e?.message || e).slice(0, 200);
    await db.from("client_errors").insert({ msg, src: "backup", page: "server" });
    return json({ error: msg }, 500);
  }
});
