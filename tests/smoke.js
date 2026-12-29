// The Show Shack · smoke tests. Run on every pull request (.github/workflows/test.yml) and locally:
//   npm i --no-save playwright@1.49.1 axe-core@4.10.2 @supabase/supabase-js@2.45.4 && npx playwright install chromium && node tests/smoke.js
// Serves the repo's own files to a real browser (no server), blocks every outside site, and checks the things people
// rely on most: the show list, the welcome walkthrough, You, Afters search, Plan a night (rides + settle up),
// calendar times, and accessibility (axe, WCAG AA) on Home in light and dark. Any failure exits 1 and blocks the PR.
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, ".."), BASE = "https://shack.test/";
const AXE = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
let SBLIB = null; try { SBLIB = require.resolve("@supabase/supabase-js/dist/umd/supabase.js"); } catch (e) {}
let failed = 0;
const ok = (name, cond, extra) => { console.log(`${cond ? "✓" : "✗"} ${name}${!cond && extra ? "  →  " + extra : ""}`); if (!cond) failed++; };

async function page(br, opts = {}) {
  const ctx = await br.newContext({ viewport: opts.vp || { width: 390, height: 844 }, colorScheme: opts.scheme || "light", serviceWorkers: "block" });
  const p = await ctx.newPage(); p.setDefaultTimeout(10000); p._errs = [];
  await p.addInitScript(() => { window.SHACK_TEST = 1; });   // be treated as a person, not a bot (core.js SH.isBot)
  p.on("pageerror", e => p._errs.push(e.message));
  await p.route("**/*", r => {
    const u = new URL(r.request().url());
    if (u.origin + "/" === BASE) { let f = u.pathname === "/" ? "/index.html" : u.pathname; const fp = path.join(ROOT, decodeURIComponent(f));
      return fs.existsSync(fp) && fp.startsWith(ROOT) ? r.fulfill({ path: fp }) : r.fulfill({ status: 404, body: "" }); }
    if (u.host === "cdn.jsdelivr.net" && /supabase-js/.test(u.pathname) && SBLIB) return r.fulfill({ path: SBLIB, contentType: "application/javascript" });
    if (u.host === "api.weather.gov") {   // National Weather Service, shaped like the real API
      if (/\/points\//.test(u.pathname)) return r.fulfill({ json: { properties: { forecast: "https://api.weather.gov/gridpoints/LOX/1,1/forecast" } } });
      const d = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
      return r.fulfill({ json: { properties: { periods: [
        { startTime: d(0) + "T18:00:00-08:00", isDaytime: false, temperature: 52, probabilityOfPrecipitation: { value: null }, shortForecast: "Mostly Clear" },
        { startTime: d(1) + "T06:00:00-08:00", isDaytime: true, temperature: 71, probabilityOfPrecipitation: { value: 60 }, shortForecast: "Chance Rain Showers" },
        { startTime: d(1) + "T18:00:00-08:00", isDaytime: false, temperature: 54, probabilityOfPrecipitation: { value: 70 }, shortForecast: "Partly Cloudy" } ] } } });
    }
    if (/supabase\.co/.test(u.host)) {
      const rpc = /rest\/v1\/rpc\/(\w+)/.exec(u.pathname);
      if (rpc && opts.rpc) { const res = opts.rpc(rpc[1], JSON.parse(r.request().postData() || "{}"));
        if (res !== undefined) return r.fulfill(res && res.status ? { status: res.status, json: res.json } : { json: res }); }
      if (/preview_friend_code/.test(u.pathname)) return r.fulfill({ json: "LUCKY-ARMADILLO" });
      if (/rest\/v1\/profiles/.test(u.pathname)) return r.fulfill({ json: opts.profile || null });
      if (/rest\/v1\/passports/.test(u.pathname)) return r.fulfill({ json: null });
      if (/rest\/v1\/calendar_links/.test(u.pathname)) return r.fulfill({ json: r.request().method() === "POST" ? { token: "11111111-2222-4333-8444-555555555555" } : null });
      return r.fulfill({ json: [] });
    }
    return r.abort();   // fonts, weather, logos, maps: the app has to work without them
  });
  if (opts.init) await p.addInitScript(opts.init, opts.arg);
  await p.goto(BASE + (opts.hash || ""), { waitUntil: "commit" });   // a #e-… link makes the app tidy the address mid-load
  await p.waitForFunction(() => document.readyState === "complete", null, { timeout: 15000 }).catch(() => {});
  await p.waitForFunction(() => typeof state !== "undefined" && state.loaded, null, { timeout: 15000 }).catch(() => {});
  await p.waitForTimeout(800);
  return p;
}
const returning = () => { localStorage.setItem("shack-new", "2026-11"); localStorage.setItem("shack-onboarded", "1"); localStorage.setItem("radar-stars", "[]"); };

(async () => {
  const br = await chromium.launch();
  try {
    // 1. Home: shows load, no script errors
    for (const vp of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
      const p = await page(br, { vp, init: returning });
      const n = await p.$$eval(".bfc", x => x.length);
      ok(`Home shows cards at ${vp.width}px (${n})`, n >= 3);
      const [hx, cx] = await p.evaluate(() => [document.querySelector("#bPicks").previousElementSibling.querySelector("h2"), document.querySelector("#bPicks .bfc")].map(e => e.getBoundingClientRect().left));
      ok(`Home cards line up with their heading at ${vp.width}px`, Math.abs(hx - cx) < 2, hx + " vs " + cx);
      ok(`No script errors on Home at ${vp.width}px`, !p._errs.length, p._errs.join(" | "));
      await p.context().close();
    }
    // 1b. Trust: every card says where it came from; no ticket button unless the link is the show's own page;
    //     "Link broken?" sends a report with no sign-in (report_listing)
    { let sent = null;
      const p = await page(br, { init: returning, rpc: (fn, body) => { if (fn === "report_listing") { sent = body; return { status: 204 }; } } });
      const r = await p.evaluate(() => {
        const evs = state.events.filter(e => !e.recurrence);
        const good = evs.find(e => tixUrl(e)), venueOnly = evs.find(e => linkKind(e.url) === "venue" && !tixUrl(e));
        const box = document.createElement("div"); box.id = "trustTest"; box.innerHTML = cardHtml(good); document.body.append(box);
        return { good: box.textContent, gate: !!box.querySelector("[data-badlink]"),
          venue: venueOnly ? cardHtml(venueOnly) : "", seller: [tixUrl({ url: "https://gametime.co/roxy-theatre-tickets/venues/the_roxy_theatre" }), tixUrl({ url: "https://www.gametime.co/venues/the-observatory" })] };
      });
      ok("Cards say where a show came from", /From /.test(r.good), r.good.slice(0, 200));
      ok("A venue page never becomes a ticket button", r.seller.every(x => x === null) && (!r.venue || /No confirmed ticket link/.test(r.venue)));
      ok("Cards with a ticket link have Link broken?", r.gate);
      await p.click("#trustTest [data-badlink]"); await p.waitForTimeout(800);
      ok("Link broken? sends a report without signing in", !!sent && sent.p_kind === "wrong" && /^[a-z0-9]{12,40}$/.test(sent.p_device || ""), JSON.stringify(sent));
      ok("No script errors with the trust line", !p._errs.length, p._errs.join(" | "));
      await p.context().close(); }
    // 2. Welcome walkthrough: first visit only, fills Plan a night, never over a shared link
    { const p = await page(br);
      ok("Walkthrough opens on a first visit", !!(await p.$("dialog.ob[open]")));
      // slides cross-fade and answers bob on the water, so wait out the fade and don't wait for "stable"
      const settled = () => p.waitForSelector(".ob-sea:not(.out)");
      const tap = async sel => { await p.waitForTimeout(320); await settled(); await p.click(sel, { force: true }); };
      await p.evaluate(() => { const b = document.querySelector("[data-ob=hello]"); b.click(); b.click(); });   // a double tap must not skip a question
      ok("Walkthrough: a double tap moves one screen", await p.waitForSelector(".ob-sea [name=a]", { timeout: 3000 }).then(() => true, () => false));
      await p.waitForTimeout(320); await p.fill(".ob-sea [name=a]", "Khruangbin"); await tap("[data-ob=music]");
      await tap(".ob-sea [data-ob=next]");                                     // skip the start point (no network here)
      await tap('[data-pick=drive][data-v="30"]'); await tap(".ob-sea [data-ob=next]");
      await tap('[data-pick=car][data-v="3"]'); await tap(".ob-sea [data-ob=next]");
      await tap('[data-pick=home][data-v="drive"]'); await p.fill(".ob-sea [name=mpg]", "32"); await tap("[data-ob=ride]");
      await tap('[data-pick=food][data-v="30"]'); await tap('[data-pick=drinks][data-v="2"]'); await p.fill(".ob-sea [name=bud]", "200"); await tap("[data-ob=haul]");
      await p.waitForTimeout(320);
      const pr = await p.evaluate(() => JSON.parse(localStorage.getItem("radar-prefs") || "{}"));
      ok("Walkthrough fills Plan a night (drive, carpool, MPG, food, drinks, budget)",
        pr.maxDrive === 30 && pr.car === 3 && pr.mpg === 32 && pr.food === 30 && pr.drinks === 2 && pr.budget === 200, JSON.stringify(pr));
      ok("Plan a night box shows the answers", (await p.inputValue("#carSel")) === "3" && (await p.inputValue("#mpgIn")) === "32");
      const sum = await p.textContent(".ob-sum");
      ok("Walkthrough summary lists the answers", /Khruangbin/.test(sum) && /3 people/.test(sum) && /\$200/.test(sum), sum);
      await tap("[data-ob=finish]"); await p.waitForTimeout(400);
      ok("Walkthrough closes and saves typed artists", !(await p.$("dialog.ob")) && /Khruangbin/.test(await p.evaluate(() => localStorage.getItem("shack-music"))));
      ok("No script errors in the walkthrough", !p._errs.length, p._errs.join(" | "));
      await p.reload(); await p.waitForTimeout(1500);
      ok("Walkthrough doesn't come back", !(await p.$("dialog.ob[open]")));
      await p.context().close(); }
    { const p = await page(br, { hash: "#e-anything" });
      ok("Walkthrough stays out of a shared show link", !(await p.$("dialog.ob[open]")));
      await p.context().close(); }
    // 2b. a crawler (no SHACK_TEST, automated browser) gets the app without the walkthrough
    { const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" }); const p = await ctx.newPage(); p.setDefaultTimeout(10000);
      await p.route("**/*", r => { const u = new URL(r.request().url()); if (u.origin + "/" === BASE) { let f = u.pathname === "/" ? "/index.html" : u.pathname; const fp = path.join(ROOT, decodeURIComponent(f)); return fs.existsSync(fp) ? r.fulfill({ path: fp }) : r.fulfill({ status: 404, body: "" }); } return /supabase\.co/.test(u.host) ? r.fulfill({ json: [] }) : r.abort(); });
      await p.goto(BASE, { waitUntil: "commit" }); await p.waitForFunction(() => document.readyState === "complete").catch(() => {}); await p.waitForTimeout(1500);
      ok("Bots and crawlers don't get the walkthrough", !(await p.$("dialog.ob[open]")) && (await p.evaluate(() => SH.isBot)));
      await ctx.close(); }
    // 3. You page + privacy link
    { const p = await page(br, { init: returning });
      await p.click("#bYouTab"); await p.waitForTimeout(800);
      ok("You page opens with Account & sync", /Account/.test(await p.textContent("#bYou")));
      ok("Privacy link is there", !!(await p.$('#bYou a[href="privacy.html"]')));
      ok("No script errors on You", !p._errs.length, p._errs.join(" | "));
      await p.context().close(); }
    // 4. Afters search filters spots and suggests shows
    { const p = await page(br, { init: returning });
      await p.click('[data-spots="after"]'); await p.waitForTimeout(600);
      const all = parseInt(await p.textContent("#bSpCount"));
      await p.click("[data-aq]"); await p.keyboard.type("bar", { delay: 20 }); await p.waitForTimeout(300);
      const some = parseInt(await p.textContent("#bSpCount"));
      ok(`Afters search narrows the list (${all} → ${some})`, all > 0 && some > 0 && some < all);
      ok("Typing keeps the search box focused", await p.evaluate(() => document.activeElement && document.activeElement.matches("[data-aq]")));
      await p.context().close(); }
    // 5. Plan a night: rides + settle up math
    { const d = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);
      const plan = { v: 1, t: "Test night", d, h: "Luke", s: [{ k: "show", n: "Show", p: "The Wiltern, Los Angeles", tm: "20:00", la: 34.0617, lo: -118.3087 }],
        r: [{ n: "Luke", s: 3, f: "" }], b: [{ n: "Luke", a: 90, w: "" }, { n: "Sam", a: 30, w: "" }], np: 4, up: 1 };
      const p = await page(br, { init: (pl) => { localStorage.setItem("shack-new", "2026-11"); localStorage.setItem("shack-onboarded", "1"); localStorage.setItem("shack-night", JSON.stringify(pl)); }, arg: plan });
      await p.evaluate(() => document.querySelector('#bTabs [data-tab="budget"]').click()); await p.waitForTimeout(800);
      const st = (await p.textContent("#bnSettle").catch(() => "")).replace(/\s+/g, " ");
      ok("Settle up: $120 over 4 people = $30 each", /\$120\.00 total · \$30\.00 each \(4 people\)/.test(st), st.slice(0, 120));
      ok("Rides summary counts cars and seats", /1 car, 3 seats/.test(await p.textContent(".bn-rides summary").catch(() => "")));
      const rt = await p.evaluate(async () => { const d = await NIGHT.decode(await NIGHT.encode(NIGHT.plan)); return d.r.length + "/" + d.b.length; });
      ok("Rides + payments survive the share link", rt === "1/2", rt);
      await p.context().close(); }
    // 6. Calendar: Pacific times land right (8 PM in December = 04:00 UTC next day; 1 AM belongs to the night before)
    { const p = await page(br, { init: returning });
      const r = await p.evaluate(() => [SH.cal.google({ title: "A", date: "2026-12-05", min: 20 * 60 }), SH.cal.google({ title: "B", date: "2026-12-05", min: 60 })].map(u => decodeURIComponent(u.match(/dates=([^&]+)/)[1])));
      ok("Calendar: 8 PM Dec 5 → 2026-12-06 04:00 UTC", r[0].startsWith("20261206T040000Z"), r[0]);
      ok("Calendar: 1 AM show goes on the next morning", r[1].startsWith("20261206T090000Z"), r[1]);
      await p.context().close(); }
    // 6b. Weather comes from the National Weather Service (Open-Meteo's free plan is non-commercial)
    { const p = await page(br, { init: returning });
      const w = await p.evaluate(() => wxGet("34.11,-118.34"));
      ok("Weather: NWS forecast becomes daily highs/lows", !!w && w.temperature_2m_max[1] === 71 && w.temperature_2m_min[1] === 54 && w.precipitation_probability_max[1] === 70, JSON.stringify(w).slice(0, 120));
      ok("Weather: tonight-only shows one temperature", !!w && w.temperature_2m_max[0] === 52 && w.temperature_2m_min[0] === 52);
      await p.context().close(); }
    // 1c. A first visit paints the next 30 days (soon.json) while the full list is still on its way, and never shows a
    //     half total; a link to a show months away still opens
    { const far = JSON.parse(fs.readFileSync(path.join(ROOT, "events.json"), "utf8")).events.filter(e => e.title && !e.hidden && !e.recurrence && e.start > new Date(Date.now() + 60 * 864e5).toISOString().slice(0, 10))[0];
      const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" }), p = await ctx.newPage(); const errs = []; p.on("pageerror", e => errs.push(e.message));
      let go; const hold = new Promise(r => go = r); await p.addInitScript(returning);
      await p.route("**/*", async r => { const u = new URL(r.request().url()); if (u.origin + "/" !== BASE) return r.abort();
        if (u.pathname === "/events.json") await hold; const f = path.join(ROOT, u.pathname === "/" ? "index.html" : u.pathname); return fs.existsSync(f) ? r.fulfill({ path: f }) : r.fulfill({ status: 404, body: "" }); });
      await p.goto(BASE, { waitUntil: "commit" }); await p.waitForSelector("#bPicks .bfc", { timeout: 15000 }).catch(() => {});
      const a = await p.evaluate(() => ({ partial: state.partial, n: state.events.length, cards: document.querySelectorAll("#bPicks .bfc").length, count: document.querySelector("[data-count]").textContent.trim() }));
      ok("First visit: cards show before the full list arrives", a.partial === true && a.cards >= 3, JSON.stringify(a)); ok("First visit: no half totals", !/\d/.test(a.count), a.count);
      go(); await p.waitForFunction(() => state.partial === false, null, { timeout: 15000 }).catch(() => {});
      const b = await p.evaluate(() => ({ n: state.events.length, count: document.querySelector("[data-count]").textContent }));
      ok("First visit: then the full list takes over", b.n > a.n && /\d/.test(b.count) && !errs.length, JSON.stringify(b) + errs.join("; ")); await ctx.close();
      const id = "e-" + far.id.toLowerCase().replace(/[^a-z0-9-]/g, "-").slice(0, 80), q = await page(br, { init: returning, hash: "#" + id }); await q.waitForTimeout(1500);
      await q.evaluate(() => render()); await q.waitForTimeout(200);   // a late redraw used to lose the show
      const far1 = await q.evaluate(() => { const c = document.querySelector("#list article.card"); return { id: c && c.id, open: !!c && c.classList.contains("open") }; });
      ok("A link to a show months away: that show is first, open, and stays", far1.id === id && far1.open, JSON.stringify(far1)); await q.context().close(); }
    // 6c. Venue cards are windows onto one pinned galaxy; the ramen bowl survives a full set of swipes
    { const errs = []; const p = await page(br, { init: returning }); p.on("pageerror", e => errs.push(e.message));
      await p.locator('#bTabs [data-tab="venues"]').click(); await p.waitForSelector(".vsky i");
      const at = () => p.evaluate(() => { const v = document.querySelector(".vsky"); return { card: v.getBoundingClientRect().top, sky: v.firstChild.getBoundingClientRect().top, n: document.querySelectorAll(".vsky").length, all: document.querySelectorAll(".vcard .vf").length }; });
      const a = await at(); await p.evaluate(() => scrollBy({ top: 150, behavior: "instant" })); const b = await at();
      ok("Venues: the galaxy stays put while cards scroll", Math.abs(a.card - b.card - 150) < 2 && Math.abs(a.sky - b.sky) < 5, JSON.stringify([a, b]));
      ok("Venues: only cards near the screen get a sky", b.n > 0 && b.n < 25 && b.n < b.all, b.n + " of " + b.all);
      await p.locator('#bTabs [data-tab="shows"], #bTabs button').first().click();
      await p.evaluate(() => { DISCO.set("ramen"); const d = document.getElementById("dball"); for (let i = 0; i < 4; i++) d.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); });
      await p.waitForTimeout(700); ok("Space ramen: four swipes, no errors", !errs.length, errs.join("; "));
      await p.context().close(); }
    // 7. A friend's shared night link opens the Night Card (with rides + settle up)
    { const d = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);
      const plan = { v: 1, t: "Shared night", d, s: [{ k: "show", n: "Big Show", p: "The Wiltern, Los Angeles", tm: "20:00" }], r: [{ n: "Sam", s: 2 }], b: [{ n: "Sam", a: 40 }], np: 2, up: 1 };
      const a = await page(br, { init: returning });
      const enc = await a.evaluate(async (pl) => NIGHT.encode(pl), plan); await a.context().close();
      const p = await page(br, { hash: "#n=" + enc }); await p.waitForTimeout(800);
      const txt = await p.textContent("#nightView").catch(() => "");
      ok("Shared night link opens the Night Card", /Shared night/.test(txt) && /Big Show/.test(txt), txt.slice(0, 80));
      ok("Night Card shows rides and settle up", /Sam \(2 seats\)/.test(txt) && /\$20\.00 each/.test(txt));
      ok("No walkthrough over a shared night", !(await p.$("dialog.ob[open]")));
      await p.context().close(); }
    // 7b. Claim a seat on a live link (#21): seats left, pick a car, someone grabs the last seat first, a car that changed
    { const d = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);
      let plan = { v: 1, t: "Live night", d, s: [{ k: "show", n: "Big Show", p: "The Wiltern, Los Angeles", tm: "20:00" }], r: [{ n: "Sam", s: 1, k: "abcd1" }, { n: "Ana", s: 2 }], up: 1 };
      let rows = [{ name: "Jo", created_at: "2026-01-01T00:00:00Z", ride: "abcd1" }], claims = [];
      const rpc = (fn, a) => {
        if (fn === "get_live_night") return [{ plan, updated_at: "2026-01-01T00:00:00Z" }];
        if (fn === "get_live_rsvps") return rows;
        if (fn === "rsvp_live_night") { rows = rows.filter(x => x.tok !== a.p_token); if (a.p_in) rows.push({ name: a.p_name, created_at: "x", ride: null, tok: a.p_token }); return rows; }
        if (fn === "claim_seat") { claims.push(a.p_ride);
          const seats = { abcd1: 1, "n:ana": 2 }[a.p_ride], taken = rows.filter(x => x.ride === a.p_ride && x.tok !== a.p_token).length;
          if (a.p_ride && taken >= seats) return { status: 400, json: { message: "car full" } };
          rows = rows.map(x => x.tok === a.p_token ? { ...x, ride: a.p_ride } : x); return rows; }
      };
      const p = await page(br, { init: returning, hash: "#L=TESTLIVE0001", rpc }); await p.waitForTimeout(800);
      let seats = (await p.textContent("#nvSeats").catch(() => "")).replace(/\s+/g, " ");
      ok("Live link: each car shows seats left", /Sam · full/.test(seats) && /Ana · 2 of 2 seats left/.test(seats), seats);
      await p.fill("#nvRsvp input[name=n]", "Kim"); await p.click("#nvRsvp .nv-in"); await p.waitForTimeout(400);
      ok("After I'm in: pick a ride, full car can't be picked", await p.$eval('[data-seat="abcd1"]', b => b.disabled).catch(() => false) && !!(await p.$('[data-seat="n:ana"]')));
      await p.click('[data-seat="n:ana"]'); await p.waitForTimeout(400);
      seats = (await p.textContent("#nvSeats").catch(() => "")).replace(/\s+/g, " ");
      ok("Claiming a seat counts down and names the rider", /Ana · 1 of 2 seats left/.test(seats) && /Riding: Kim/.test(seats) && claims[0] === "n:ana", seats);
      await p.click('[data-seat=""]'); await p.waitForTimeout(400);
      ok("Getting there myself frees the seat", /Ana · 2 of 2 seats left/.test(await p.textContent("#nvSeats")) && claims[1] === null);
      rows.push({ name: "Lu", created_at: "y", ride: "n:ana" }, { name: "Max", created_at: "z", ride: "n:ana" });   // two friends grab both seats first
      await p.click('[data-seat="n:ana"]'); await p.waitForTimeout(600);
      ok("Two people, one seat: the loser is told and the car shows full", /Someone just took that seat/.test(await p.textContent("#nToast").catch(() => "")) && /Ana · full/.test(await p.textContent("#nvSeats")));
      await p.context().close();
      // the planner removed the car you were in
      plan = { ...plan, r: [{ n: "Sam", s: 1, k: "abcd1" }] };
      const q = await page(br, { hash: "#L=TESTLIVE0001", rpc, init: () => { localStorage.setItem("shack-new", "2026-11"); localStorage.setItem("shack-onboarded", "1");
        localStorage.setItem("shack-rsvp-in", JSON.stringify({ TESTLIVE0001: "Kim" })); localStorage.setItem("shack-rsvp-ride", JSON.stringify({ TESTLIVE0001: "n:ana" })); } });
      await q.waitForTimeout(800);
      ok("A removed car asks you to pick a ride again", /Your car changed/.test(await q.textContent("#nvRsvp").catch(() => "")));
      ok("Live link: no script errors", !q._errs.length && !p._errs.length, [...p._errs, ...q._errs].join(" | "));
      await q.context().close();
      // planner side: riders show under each car in the builder
      const r = await page(br, { rpc: (fn) => fn === "get_live_rsvps" ? [{ name: "Jo", created_at: "x", ride: "abcd1" }, { name: "Kim", created_at: "y", ride: "gone1" }] : undefined,
        init: (pl) => { localStorage.setItem("shack-new", "2026-11"); localStorage.setItem("shack-onboarded", "1"); localStorage.setItem("shack-night", JSON.stringify(pl));
          localStorage.setItem("shack-night-id", "testnight1"); localStorage.setItem("shack-live", JSON.stringify({ testnight1: "TESTLIVE0001" })); }, arg: { ...plan, h: "Luke" } });
      await r.evaluate(() => document.querySelector('#bTabs [data-tab="budget"]').click()); await r.waitForTimeout(800);
      const rides = (await r.textContent(".bn-rides").catch(() => "")).replace(/\s+/g, " ");
      ok("Builder: riders listed under their car", /Riding: Jo/.test(rides), rides.slice(0, 160));
      ok("Builder: riders whose car is gone are flagged", /Need a new ride.*Kim/.test(rides), rides.slice(0, 200));
      await r.context().close(); }
    // 8. Monthly recap + "claim your name" line
    { const ym = new Date().toISOString().slice(0, 7);
      const p = await page(br, { init: (ym) => { localStorage.setItem("shack-new", "2026-11"); localStorage.setItem("shack-onboarded", "1");
        localStorage.setItem("shack-nlog", JSON.stringify({ a: { d: ym + "-02", g: 1 } })); localStorage.setItem("shack-me-pending", JSON.stringify({ name: "Test Person", code: "LUCKY-ARMADILLO" })); }, arg: ym });
      await p.click("#bYouTab"); await p.waitForTimeout(800);
      const day = new Date().getDate();
      if (day > 7) ok("Monthly recap shows nights out", /1\s*night out/.test(await p.textContent(".byou-recap").catch(() => "")));
      ok("Walkthrough name waits to be claimed", /Test Person/.test(await p.textContent(".bso-claim").catch(() => "")));
      await p.context().close(); }
    // 9. Signed in (mocked account): sync line and the Delete my account button
    if (SBLIB) { const b64 = o => Buffer.from(JSON.stringify(o)).toString("base64url");
      const jwt = b64({ alg: "HS256", typ: "JWT" }) + "." + b64({ sub: "u1", email: "test@example.invalid", exp: 4e9, role: "authenticated", aud: "authenticated" }) + ".x";
      const sess = { access_token: jwt, refresh_token: "r", token_type: "bearer", expires_in: 3600, expires_at: 4e9, user: { id: "u1", email: "test@example.invalid", aud: "authenticated", role: "authenticated" } };
      const p = await page(br, { profile: { name: "Tester", friend_code: "LUCKY-ARMADILLO", on_leaderboard: false, share_ratings: false },
        init: (s) => { localStorage.setItem("shack-new", "2026-11"); localStorage.setItem("shack-onboarded", "1"); localStorage.setItem("sb-tdahsfxcfsgalfqhsnal-auth-token", JSON.stringify(s)); }, arg: sess });
      await p.waitForTimeout(1200); await p.click("#bYouTab"); await p.waitForTimeout(1500);
      ok("Signed in: You shows the synced account", /Synced to/.test(await p.textContent("#bCloud").catch(() => "")));
      ok("Signed in: your name shows", /Tester/.test(await p.evaluate(() => (document.querySelector('#bSocial input[name="n"]') || {}).value || "")));
      ok("Signed in: no friends or leaderboard", !/friend code|leaderboard/i.test(await p.textContent("#bYou").catch(() => "")));
      await p.evaluate(() => { document.querySelector("[data-ymore]").open = true; }); await p.click('[data-calk="on"]').catch(() => {}); await p.waitForTimeout(500);
      ok("Signed in: calendar link turns on", /^https:\/\/calendar\.google\.com\/calendar\/r\?cid=webcal|^webcal:/.test(await p.getAttribute("#bCal a", "href").catch(() => "") || ""));
      ok("Delete my account needs two taps", await (async () => { await p.click('[data-cl="del"]'); return /Tap again/.test(await p.textContent('[data-cl="del"]')); })());
      ok("No script errors signed in", !p._errs.length, p._errs.join(" | "));
      await p.context().close(); }
    else ok("Signed-in checks (needs @supabase/supabase-js installed)", false, "npm i --no-save @supabase/supabase-js@2.45.4");
    // 10. Theme switch: forcing dark on a light phone (and light on a dark one) changes the page
    for (const [scheme, force] of [["light", "dark"], ["dark", "light"]]) {
      const p = await page(br, { scheme, init: returning });
      const before = await p.evaluate(() => getComputedStyle(document.body).backgroundColor);
      await p.evaluate((f) => SH.theme.set(f), force); await p.waitForTimeout(300);
      const after = await p.evaluate(() => getComputedStyle(document.body).backgroundColor);
      ok(`Theme: ${force} on a ${scheme} phone changes the page`, before !== after, before + " → " + after);
      await p.reload({ waitUntil: "commit" }); await p.waitForFunction(() => document.readyState === "complete").catch(() => {}); await p.waitForTimeout(800);
      ok(`Theme: ${force} is remembered`, (await p.evaluate(() => getComputedStyle(document.body).backgroundColor)) === after);
      await p.context().close();
    }
    // 11. Accessibility: axe WCAG AA on Home, light and dark
    for (const scheme of ["light", "dark"]) {
      const p = await page(br, { scheme, init: returning });
      await p.addScriptTag({ content: AXE });
      const v = await p.evaluate(async () => (await axe.run(document, { runOnly: ["wcag2a", "wcag2aa"] })).violations.map(x => `${x.id} (${x.nodes.length})`));
      ok(`Accessibility: no WCAG AA problems on Home (${scheme})`, !v.length, v.join(", "));
      await p.context().close();
    }
  } catch (e) { ok("Test run finished", false, e.message.split("\n")[0]); }
  await br.close();
  console.log(failed ? `\n${failed} check(s) failed` : "\nAll checks passed");
  process.exit(failed ? 1 : 0);
})();
