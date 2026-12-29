// The Show Shack · calendar link (Supabase Edge Function, free plan). Calendar apps fetch it a few times a day and can't
// sign in, so the secret token in the link is the key (calendar_links, supabase/calendar-backup.sql). It only ever answers
// with that person's starred shows: no name, no email.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import { calendar, starredEvents } from "./ics.js";

const APP = "https://theshowshack.com/";
Deno.serve(async (req) => {
  const t = new URL(req.url).searchParams.get("t") || "";
  if (!/^[0-9a-f-]{36}$/.test(t)) return new Response("Not found", { status: 404 });
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: link, error } = await db.from("calendar_links").select("user_id").eq("token", t).maybeSingle();
  if (error) return new Response("Try again later", { status: 503 });
  if (!link) return new Response("Not found", { status: 404 });
  const [{ data: p, error: pe }, r] = await Promise.all([db.from("passports").select("data").eq("user_id", link.user_id).maybeSingle(), fetch(APP + "events.json", { cache: "no-store" })]);
  if (pe || !r.ok) return new Response("Try again later", { status: 503 });   // never an empty calendar by accident
  const stars: string[] = p?.data?.k?.["radar-stars"]?.v || [];
  const evs = (await r.json()).events || [];
  return new Response(calendar(starredEvents(evs, stars), APP), { headers: { "Content-Type": "text/calendar; charset=utf-8", "Cache-Control": "private, max-age=900" } });
});
