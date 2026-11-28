// The Show Shack · smoke tests. Run on every pull request (.github/workflows/test.yml) and locally:
//   npm i --no-save playwright@1.49.1 axe-core@4.10.2 && npx playwright install chromium && node tests/smoke.js
// Serves the repo's own files to a real browser (no server), blocks every outside site, and checks the things people
// rely on most: the show list, the welcome walkthrough, You, Afters search, Plan a night (rides + settle up),
// calendar times, and accessibility (axe, WCAG AA) on Home in light and dark. Any failure exits 1 and blocks the PR.
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, ".."), BASE = "https://shack.test/";
const AXE = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
let failed = 0;
const ok = (name, cond, extra) => { console.log(`${cond ? "✓" : "✗"} ${name}${!cond && extra ? "  →  " + extra : ""}`); if (!cond) failed++; };

async function page(br, opts = {}) {
  const ctx = await br.newContext({ viewport: opts.vp || { width: 390, height: 844 }, colorScheme: opts.scheme || "light", serviceWorkers: "block" });
  const p = await ctx.newPage(); p.setDefaultTimeout(10000); p._errs = [];
  p.on("pageerror", e => p._errs.push(e.message));
  await p.route("**/*", r => {
    const u = new URL(r.request().url());
    if (u.origin + "/" === BASE) { let f = u.pathname === "/" ? "/index.html" : u.pathname; const fp = path.join(ROOT, decodeURIComponent(f));
      return fs.existsSync(fp) && fp.startsWith(ROOT) ? r.fulfill({ path: fp }) : r.fulfill({ status: 404, body: "" }); }
    if (/supabase\.co/.test(u.host)) return /preview_friend_code/.test(u.pathname) ? r.fulfill({ json: "LUCKY-ARMADILLO" }) : r.fulfill({ json: [] });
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
      ok(`No script errors on Home at ${vp.width}px`, !p._errs.length, p._errs.join(" | "));
      await p.context().close();
    }
    // 2. Welcome walkthrough: first visit only, skippable, never over a shared link
    { const p = await page(br);
      ok("Walkthrough opens on a first visit", !!(await p.$("dialog.ob[open]")));
      await p.click("[data-ob=next]"); await p.click("[data-ob=next]"); await p.click("[data-ob=next]");
      await p.fill(".ob-in", "Test Person"); await p.click("[data-ob=name]"); await p.waitForTimeout(500);
      ok("Friend code dice shows a code", /lucky armadillo/.test(await p.textContent("#obCode")));
      await p.click("[data-ob=next]"); await p.click("[data-ob=finish]"); await p.waitForTimeout(400);
      ok("Walkthrough closes and saves the name", !(await p.$("dialog.ob")) && /Test Person/.test(await p.evaluate(() => localStorage.getItem("shack-me-pending"))));
      await p.reload(); await p.waitForTimeout(1500);
      ok("Walkthrough doesn't come back", !(await p.$("dialog.ob[open]")));
      await p.context().close(); }
    { const p = await page(br, { hash: "#e-anything" });
      ok("Walkthrough stays out of a shared show link", !(await p.$("dialog.ob[open]")));
      await p.context().close(); }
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
    // 7. Accessibility: axe WCAG AA on Home, light and dark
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
