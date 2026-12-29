// Starred shows -> one calendar. Same rules as the app's own calendar buttons (core.js SH.cal, app.js shackCalEv): LA time,
// shows before 6 AM belong to the night before, no clock time = all day. Plain JS so tests/calendar.test.mjs can run it.
const pad = (n) => String(n).padStart(2, "0");
const stamp = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
const esc = (v) => String(v ?? "").replace(/\\/g, "\\\\").replace(/[,;]/g, (c) => "\\" + c).replace(/\r?\n/g, "\\n");
function clock(t) {
  t = String(t || ""); const m = /(\d{1,2})(?::(\d\d))?\s*([ap])\.?\s?m\b/i.exec(t);
  const r = /\b(\d{1,2})(?::(\d\d))?\s*(?:[–—-]|to)\s*(\d{1,2})(?::(\d\d))?\s*([ap])\.?\s?m\b/i.exec(t);
  if (r && (!m || r.index < m.index)) { const pm = /p/i.test(r[5]), end = (+r[3] % 12 + (pm ? 12 : 0)) * 60 + (+r[4] || 0); let h = +r[1] % 12 + (pm ? 12 : 0); if (h * 60 + (+r[2] || 0) > end) h = (h + 12) % 24; return h * 60 + (+r[2] || 0); }
  return m ? (+m[1] % 12 + (/p/i.test(m[3]) ? 12 : 0)) * 60 + (+m[2] || 0) : null;
}
const startMin = (t) => /^\s*(afternoon|morning|evening|noon-?ish|all day)/i.test(String(t || "")) ? null : clock(t);
function laUTC(y, mo, d, min) {
  const want = Date.UTC(y, mo - 1, d, 0, min); let t = want;
  const f = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" });
  for (let i = 0; i < 2; i++) { const p = {}; f.formatToParts(new Date(t)).forEach((x) => p[x.type] = +x.value); t += want - Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute); }
  return new Date(t);
}
const dplus = (s, n) => { const [y, m, d] = s.split("-").map(Number), x = new Date(Date.UTC(y, m - 1, d + n)); return x.getUTCFullYear() + pad(x.getUTCMonth() + 1) + pad(x.getUTCDate()); };
// calendar lines are at most 75 bytes; longer ones continue on the next line after a space
function fold(line) {
  const out = []; let cur = "", n = 0; const enc = new TextEncoder();
  for (const ch of line) { const b = enc.encode(ch).length; if (n + b > 73) { out.push(cur); cur = " "; n = 1; } cur += ch; n += b; }
  return [...out, cur].join("\r\n");
}

export function starredEvents(evs, stars) {
  const want = new Set(stars), key = (e) => (e.added ? "p:" : "e:");
  return evs.filter((e) => e.title && !e.hidden && /^\d{4}-\d\d-\d\d/.test(e.start || "") && !e.recurrence &&
    [e.id, ...(Array.isArray(e.aka) ? e.aka : [])].some((id) => want.has(key(e) + id)));
}
export function calendar(evs, app, now = new Date()) {
  const L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//The Show Shack//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:My Show Shack shows", "REFRESH-INTERVAL;VALUE=DURATION:PT12H", "X-PUBLISHED-TTL:PT12H"];
  for (const e of evs) {
    const date = e.start.slice(0, 10), [y, m, d] = date.split("-").map(Number), min = startMin(e.time);
    const hid = "e-" + String(e.id).toLowerCase().replace(/[^a-z0-9-]/g, "-").slice(0, 80);
    L.push("BEGIN:VEVENT", "UID:" + hid + "@showshack", "DTSTAMP:" + stamp(now));
    if (min == null) L.push("DTSTART;VALUE=DATE:" + dplus(date, 0), "DTEND;VALUE=DATE:" + dplus(e.kind === "festival" && e.end > date ? e.end.slice(0, 10) : date, 1));
    else { const st = laUTC(y, m, d, min < 360 ? min + 1440 : min); L.push("DTSTART:" + stamp(st), "DTEND:" + stamp(new Date(st.getTime() + 180 * 6e4))); }
    if (e.status === "cancelled") L.push("STATUS:CANCELLED");
    L.push("SUMMARY:" + esc((e.status === "cancelled" ? "CANCELLED: " : "") + e.title), "LOCATION:" + esc([e.venue, e.city].filter(Boolean).join(", ")),
      "DESCRIPTION:" + esc([e.artists, e.time ? "Time: " + e.time : "Time TBA", app + "#" + hid, "Check the seller's page before you go."].filter(Boolean).join("\n")), "URL:" + app + "#" + hid, "END:VEVENT");
  }
  return [...L, "END:VCALENDAR", ""].map(fold).join("\r\n");
}
