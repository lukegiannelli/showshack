You're doing a full review of The Show Shack (theshowshack.com): a SoCal live-events app that's a plain static
site on GitHub Pages, with Supabase for accounts, sync, friends and counts. Read CLAUDE.md first and follow it.
Its rules override anything here.

Goal: the app should feel like you paid for it. Calm, fast, obvious. People come for what's on, when, how much
and how far. Find what's redundant, slow, inconsistent or unsafe, and fix it without losing anything people use.

## How to work
1. Audit first, change nothing. Read every file: index.html, app.js, b.js, the feature files (you.js, music.js,
   night.js, spots.js, onboard.js, shore.js, social.js, cloud.js, track.js, tix.js, tonight.js, flyer.js, ...),
   all the CSS, sw.js, supabase/, scripts/ and tests/smoke.js. Run the app in Playwright at 390px and 1440px,
   in light and dark, as a first-time visitor and as a returning one.
2. Write the findings to docs/audit.md. One line each: what's wrong, where (file:line), why it matters, how you'd
   fix it, effort (S/M/L) and risk. Sort by impact. Then stop and wait for me to pick what to fix.
3. Once I've picked, fix it in small PRs, one theme per PR. Each PR says in plain English what changed, what I
   should check on my phone, and before/after screenshots at 390px and 1440px.

## What to look for
**Redundancy and dead code**
- Leftovers from the old layout. app.js still builds things that b.js replaces (e.g. `renderVenues(){}`, `.ui-b`
  overrides that hide old markup). Same goes for duplicate helpers (several escape functions, date formatting,
  drive maths, toasts), CSS rules that cancel each other, unused classes and ids, and features with two entry
  points that do the same thing.
- Before you delete anything, show me it's unused: no callers, no CSS hook, no test.

**Speed and smoothness**
- The page runs several WebGL scenes (bg.js, water.js, nebula.js, shore.js, disco.js). Check that each one stops
  when it's off-screen or hidden, and that the page never has more than one heavy scene running at a time.
- Rendering 900+ show cards: measure the time to first paint and how long each filter or tab change takes.
  Find the slow paths (full re-renders, layout thrash, big innerHTML rebuilds).
- Page weight: total JS and CSS, images, fonts. Find what can be smaller or loaded later without a build step.
- sw.js: does a new version always reach phones? Do offline Home and Saved work? Is anything cached forever by
  mistake?

**UI polish**
- Consistency: type scale, button styles, spacing, corner radius, card shapes, icons, and how empty, loading and
  error states read. Flag anything that looks like it came from a different app.
- Phone first: tap targets of at least 44px, nothing running off the screen, carousels peeking properly,
  inputs not hidden by the keyboard, safe-area insets.
- Light and dark mode: contrast (WCAG AA), and text on photos or water stays readable.
- Copy: plain, short, the same word for the same thing everywhere.

**Safety and privacy**
- XSS: every place data or user input goes into innerHTML is escaped. Every external link has
  rel="noopener" and passes through safeUrl or an equivalent.
- Supabase: run the security and performance advisors. Check that RLS is on for every table and the policies
  match what each feature needs. Check every SECURITY DEFINER function (search_path set, inputs validated, can't
  be called to read or write other people's data). Check rate limits on public RPCs (count_feature, leaderboard,
  preview_friend_code). Report what you find; don't change the database without asking me.
- The "music" function, which reads public playlist links: can it be pointed at internal or arbitrary URLs
  (SSRF)? Are there timeouts and size limits?
- Secrets: nothing private is committed (keys, tokens, owner emails). Public keys that are public by design are
  fine; say which ones they are.
- Privacy: location and the start point stay on the device unless the person signs in and syncs. The
  privacy.html page matches what the code actually does.
- Account deletion really deletes.

## Rules
- No build step, no framework, no new paid services, no new trackers.
- Never invent data. "Time TBA" and null are correct answers.
- Don't hand-edit events.json, fresh.json or venue-sources.json.
- When you change a CSS or JS file, bump its ?v= in index.html and bump CACHE in sw.js.
- Syntax-check every JS file you touch, and run tests/smoke.js. Add a smoke test for every bug you fix.
- Keep every feature people use, unless I agree to cut it.
- When you're unsure, say "I don't know" and ask. Don't guess.
