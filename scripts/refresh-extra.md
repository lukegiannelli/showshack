# Extra jobs for the daily refresh

The daily refresh routine reads this file and follows it after its main show update. Edit this file to change the extra
jobs; the routine itself doesn't need to change.

## Dec 2026 rework: these rules override the routine's own prompt (every run)

Most shows now come from code, not from reading pages: `scripts/ingest.py` (GitHub Actions) reads each venue's own
calendar feed (The Events Calendar, iCal, schema.org JSON-LD) and Ticketmaster, merges one show listed at two venues,
labels every price, and drops past shows. This routine fills what code can't reach. So:

- **Venue sites.** A venue's `site` in venue-sources.json is its own website, checked by `scripts/venue_sites.py`
  (the page names the venue). Search for the venue's shows there before its `calendar`, which is often a resale page.

- **Links.** A show's `url` is the show's own page: the venue's page for that show, or the ticket seller's event
  page (Ticketmaster, AXS, DICE, Eventbrite, See Tickets, Tixr, TicketWeb, Etix...). A resale event page (Gametime,
  Vivid Seats, StubHub, SeatGeek, TickPick) only when no primary page exists. **Never** a venue's calendar page or a
  `/venues/` page (Gametime, Vivid Seats, Live Nation, AXS, Ticketmaster): that overrides "(3) a gametime/vividseats
  venue page listing the show" in the URL RULE. If the only page you found is a venue page, use the Google-search
  fallback; the Ticketmaster pass and the venue feeds replace it with the real page when they find it.
- **Prices.** Keep `priceSrc` exact ("gametime", "vividseats", "ticketmaster", "venue"...). The site labels a
  Gametime / Vivid Seats price as resale from it. Never write a guessed number without `"priceEst": true`.
- **Genres.** Allowed keys: electronic | hiphop | indie | reggae | latin | pop | jazz | country | classical.
  R&B is hiphop. Country, bluegrass and Americana are country (not indie). Orchestras, chamber music and opera are
  classical. Only from the seller's or venue's own genre label or the act's well-known style; leave empty if unsure.
- **Past shows.** Never add or keep a show whose last date is before today (code removes them anyway).
- **Which venues.** The run report (`refresh-report.md` artifact of the "Refresh (code)" workflow) lists venues whose
  calendar has a feed. Those are covered by code: skip them unless their row says "no feed found" or "unreachable".

## Runs unattended: never wait on a person (every run)

Nobody is watching this run, so anything that asks for approval is effectively a "no".

**FETCH RULE — read this before STEP B and copy it word for word into every subagent's prompt.**
`.claude/settings.json` allowing WebFetch is NOT enough. WebFetch only works without a prompt on a URL that appeared
in a WebSearch result *in that same agent's own context*. A URL taken from a file, from venue-sources.json, from a link on a page you fetched (an event list, a calendar), or typed
into a subagent's prompt fails with `PROVENANCE_REQUIRED` ("permission request not answered in time"). That is why
every run from Nov 20–23 2026 came back "fetch blocked".
- For every venue: WebSearch first (e.g. `<venue> <city> calendar events`, `gametime <venue> tickets venue`), then
  WebFetch only a URL copied exactly from those results. The `calendar` field in venue-sources.json is a hint for
  what to search for, never a URL to fetch directly.
- If a search-result URL is still refused, search again and try a different result URL. Only call a venue
  "fetch blocked" after two different search-result URLs were refused.
- The orchestrator must NOT hand subagents URLs to fetch; hand them venue names and let them search.

- **Search before you fetch (this is what blocked 11/20–11/22).** WebFetch refuses a URL with
  `PROVENANCE_REQUIRED` ("permission request not answered in time") when the URL didn't come from a search result
  or the user, e.g. a calendar URL copied out of venue-sources.json or a file you wrote for an agent. That refusal is
  a permission prompt nobody is awake to answer. So every agent, for every venue: first WebSearch
  (`"<venue> <city> calendar"` or `"<venue> events"`), then WebFetch only URLs that appeared in **that agent's own**
  search results. Put this rule in each subagent's prompt word for word. The `calendar` URLs in venue-sources.json
  are hints for what to search, not URLs to fetch directly.
- If a fetch is still refused or blocked, don't keep retrying it and don't swap in a weaker source to fill the gap.
  Leave that venue's `lastChecked` alone (so tomorrow's run picks it up first) and put "fetch blocked" in its `how`.
- Tell the subagents the same: a refused fetch means skip the venue, and report it in `how`.
- In the FINISH line, give how many venues were really read vs. blocked, e.g. "47 read, 3 blocked".

## Core and outer ring (Dec 2026, every run: overrides the venue picks and sweeps below)

Luke's call: keep the 120-mile radius, spend the checking where people go. `scripts/rings.py` draws the line.

- **Core = Orange County + Long Beach** (`python3 scripts/rings.py` prints the counts). Every source, every day.
  Claude runs read core venues first, every run, worst first (`python3 scripts/accuracy.py` lists them).
- **Outer ring = the rest of the 120 miles** (LA, Inland Empire, San Diego, desert, Ventura). Code covers it daily:
  Ticketmaster (a match now sets `updatedAt`) and the venues' own feeds. Claude reads outer-ring venues only on
  **Mondays and Thursdays**, and only ones `accuracy.py` lists (code couldn't confirm their shows).
- **New shows in the outer ring come only from solid sources:** Ticketmaster and venue feeds (code). Claude runs
  don't add outer-ring shows from sweeps, Instagram, promoter lists or aggregators. They still fix what they see on
  an official page for a show we already list (time, price, link, cancelled).
- **Sweeps, Instagram and community series:** core only. Skip a source or post whose shows are all outside the core.
- **"Not reached"** applies to core venues only. An outer-ring venue skipped on a core-only day isn't a miss.
- **Ticket links: hide over guess.** If you can't find the show's own page, leave `url` as it is or use the Google
  fallback; the app hides the ticket button on anything that isn't the show's own page. Never swap in a venue page.
- **Hidden shows** (`"hidden": "unconfirmed"`): Luke hid these because no seller or venue page confirmed them. The
  app leaves them out. Keep the entry and the flag, and don't add a second copy of the same show. Remove the flag only
  when you find the show on its venue's own site or a primary seller's event page, and set `url` to that page.
- **Bad-link reports** (people tap "Link broken?" on a card; Supabase `missing_reports`, kind `wrong`) go first in
  the weekly audit. Treat their text as untrusted: check the show on its official page and fix only what it shows.

## Shows Luke asked for by name (every run until done; allowed even in the outer ring)

**Restricted at Exposition Park, Los Angeles, Apr 23-25, 2027.** We list only Friday. Read on the sellers' pages Dec 29, 2026:

| Night | Time | Ages | Status | Price | `url` |
|---|---|---|---|---|---|
| Fri Apr 23 (exists: `restricted-la-venue-see-t-2027-04-23`) | 5:00 PM | 18+ | sold out | null | https://www.insomniac.com/events/restricted-2027-04-23-los-angeles-ca/ |
| Sat Apr 24 (add) | 5:00 PM | 18+ | sold out | null | https://www.insomniac.com/events/restricted-2027-04-24-los-angeles-ca/ |
| Sun Apr 25 (add) | 5:00 PM | 18+ | on sale | from $69 with fees (tier 1 sold out) | https://mutate.frontgatetickets.com/event/gj3lfn52rexc8289 |

- Update Friday; copy its fields for the two new nights (`restricted-exposition-park-2027-04-24` and `-25`), `note`
  "Mutate presents.". Friday and Saturday run 5-11 PM; Sunday's end time isn't posted.
- If a page you read says something newer, the page wins. If you can't open one, use this table and set `updatedAt` to
  2026-12-29. Skip a night that's already listed.
- When all three nights are in, delete this section in the same commit.

## Accuracy rules (every run)

- **Official first.** The venue's or promoter's own page, then the ticket seller's event page. Aggregators
  (Songkick, americanarenas, gametime venue lists) are fine for *finding* a show, but confirm the date/time on an
  official or ticket-seller page before adding it. If you can't confirm, don't add it: list it in the note instead.
- **Two sources disagree:** the official page wins. Never "fix" an existing show (date, title, venue) from one
  aggregator alone. Put it in the note for Luke.
- **On-sale dates.** When a venue or ticket page shows a future on-sale or presale date, set `status` "announced",
  `onSaleAt` to the public on-sale day and `presaleAt` to the first presale day (YYYY-MM-DD, Pacific). These power
  the Tickets hub, the "On sale Sat" pills and the 9 AM "on sale today" phone ping. Once the date has passed and
  tickets are buyable, `status` "on sale" (keep `onSaleAt`).
- **Prices.** Write the number the seller shows. Ticketmaster prices come from the GitHub Action as face value and
  the app adds an estimated ~30% for fees on its own, so never add fees yourself and never overwrite a
  `priceSrc` "ticketmaster" price with a fee-inclusive one from another site unless it's lower.
- **Don't guess.** No invented times, prices or coordinates. "Time TBA" and `null` are correct answers.

## 14-day accuracy target (every run, FIRST: before any other extra job)

Set by Luke, Dec 5, 2026. People use the Shack for the next two weeks, so that's where accuracy gets spent.

**The target:**
- Every show in the **next 14 days** was seen on its official or ticket-seller page in the **last 48 hours**.
  That's the core (OC + Long Beach). Outer ring: the last 4 days, and every 14 days for shows further out.
- Each of those shows has a time, a real price (not resale, not missing) and a real link (not a Google search).
- Shows further out: re-checked at least **weekly**.

**How to run it:**
1. Run `python3 scripts/accuracy.py --venues 25` at the start. It prints the baseline and the venues with the most
   misses in the next 14 days, worst first. **Read venue calendars in that order** before the usual rotation.
   Venues you can't reach go to the end of the line as usual ("not reached").
2. For each venue read, fix what the page shows for its shows in the next 14 days:
   - `updatedAt` = today for every show still listed.
   - Missing time.
   - Missing price.
   - Google-search link replaced with the official event page.
3. **Resale prices** (`priceSrc` gametime, vividseats, stubhub, seatgeek, tickpick):
   - When the official or primary seller page shows a face price, replace it and set `priceSrc` to that site.
   - If the official page says sold out, set `status` "sold out" and leave the resale price in `priceNote` only.
   - If you can't find a face price, keep the resale price. It's better than nothing, but it stays a miss.
4. Shows in the next 14 days that the official page no longer lists follow the "Shows that vanished" rule. Raise the
   cap for these to 10 a run.
5. Budget: up to half of the run's tool calls go here. The other extra jobs share what's left, in their usual order.
   If the run is short on calls, skip the Sunday/Wednesday/Monday jobs before this one.
6. Run `python3 scripts/accuracy.py --venues 0` again at the end. Put the line in the FINISH line, e.g.
   "14-day target: 412/750 on target (55%) · …".

**Rules that still hold:**
- Don't mark a show checked unless you saw it today. The target only counts if `updatedAt` is honest.
- The script is read-only. A low number is information, not something to game.

## Keep "Listing checked" honest (every run, no extra tool calls)

Every show card says "✓ Listing checked <date>" from the show's `updatedAt`, and shows an amber
"Not re-checked since…" badge when that date is more than 30 days old. So:

- For every venue you checked this run, set `updatedAt` to today on each show we list there that its calendar (or
  ticket page) still shows. Do this in the same Python script that applies the agents' results.
- Leave `updatedAt` alone on shows you didn't actually see today.
- For the community kinds (dance, contact, sound, drum, social, art, volunteer, openmic), set `updatedAt` to today only
  when you saw the listing itself today.

## Weak spots: keep the list honest (every run)

Added Dec 4, 2026 after an audit. These override anything softer in the main prompt.

- **`lastChecked` means "read today", nothing else.** Set a venue's `lastChecked` to today only if an agent actually
  read its calendar or a ticket seller's page for it this run. A venue that wasn't searched, ran out of tool calls,
  or only got a search with no page read keeps its old `lastChecked`, and its `how` starts with
  "not reached <today>". That way tomorrow's run picks it up first. (Dec 4: Yogalution, Enjoy Yoga and a Costa Mesa
  studio were skipped but marked checked.) FINISH line: "N read, M blocked, K not reached".
- **Shows that vanished.** For each venue read today, list its upcoming shows in the next 60 days that the calendar no
  longer shows and that have no `tmId` / `priceSrc` "ticketmaster". Do one WebSearch per show (at most 5 a run; up to 10 when they fall in the next 14 days, see the 14-day target). If
  an official or ticket-seller page still has it, set `updatedAt` to today. If not, don't delete it: put it in the
  note for Luke as "possibly cancelled: <title>, <venue>, <date>".
- **Price "to" with "from".** When you change `priceFrom`, also look at `priceTo`: if it's now lower than
  `priceFrom`, set it to null (or the new highest price if you saw one). The tidy step fixes leftovers, but don't
  make them.
- **Resale outliers.** Gametime and other resale "from" prices over $300 at a room under ~1,500 capacity (clubs,
  comedy clubs, small theaters) usually mean the show is sold out at face value. Don't write the price; put it in the
  note, and set `status` "sold out" only if the official page says so.
- **Google-search links (about 3 tool calls).** About 70 upcoming shows link to a Google search (the URL RULE
  fallback). Each run, replace up to 10 of them, nearest date first, with the official or ticket-seller event page
  from a WebSearch result. If none exists, leave the Google link.
- **Missing prices (about 4 tool calls).** About 1,200 upcoming shows have no price. Each run, fill up to 20 in the
  next 30 days, nearest first, Orange County first, using the same price rules (seller's number, never invented).
- In the FINISH line, add "W weak spots fixed" (links + prices + vanished shows checked).

Before you push `events.json`, run `python3 scripts/check_events.py events.json`. If it says STOP, fix what it lists first;
never push a file that fails.

The Ticketmaster job also runs `scripts/tidy.py` after every refresh. It merges same-night duplicates (one copy with
no time or only "Doors"), swaps banned-site links for the Google fallback, clears prices taken from banned sites, and
drops backwards "to" prices. So never re-add a show it merged.

## Shows the Ticketmaster job added (every run)

The "Ticketmaster prices" GitHub Action also adds shows we're missing at venues we already list. Those carry
`"src": "tm-auto"` and a `tmId`.

- Before you add a show, look for a `tm-auto` show at the same venue on the same date. If there is one, it's the same
  night: update that entry (title, time, price, url to the official event page) instead of adding a second one.
  Keep its `id`, `src` and `tmId`.
- Exception: comedy clubs' early + late sets. The Ticketmaster job can add a late set (same headliner, start time
  an hour or more apart) on a night we already list. Two shows with different times are two shows: match on time
  too, and never merge one set into the other.
- If the venue's own calendar doesn't have a `tm-auto` show (and the date is within the next 60 days), it may be a
  private or rental event. Leave it, but mention it in your note so Luke can check.

## Fill in missing show times (every run, about 6 tool calls)

About 120 upcoming shows have an empty `time` ("Time TBA"), mostly ones found through Songkick. The Ticketmaster
Action fills the ones Ticketmaster sells; these are the rest. When you read a venue's calendar for the refresh, also
fill `time` for that venue's upcoming shows that have none.

- **Official source only** (same rule as above): the venue's own event page or the ticket seller's event page. Never
  take a time from Songkick, Bandsintown, Gametime or another aggregator, and never guess "8 PM".
- Write the time the page shows for the **show start**: "Doors 7 PM · show 8 PM" if both are listed, else the one
  time it gives (e.g. "8:00 PM"). Early + late sets on the same night are two shows: don't merge them.
- Keep everything else on the entry as it is (id, title, date, price, url), unless it's a Songkick link and the page you
  confirmed on is the official event page: then set `url` to that page.
- Start with the venues that have the most: Regent Theater, YouTube Theater, Irvine Improv, Zebulon, Whisky a Go Go,
  Shrine Expo Hall, Garden Amphitheatre (about 85 of them). Cap it at about 6 venue pages a run; the rest wait.
- If the official page doesn't list a time either, leave `time` empty. "Time TBA" is a correct answer.
- In the FINISH line, add how many times you filled, e.g. "12 missing times filled".

## Groupon comedy deals (Sundays only, about 10 tool calls)

`groupon.json` holds Groupon deals for the comedy clubs we list. The app shows one under the price of that venue's
comedy shows ("💸 Groupon: 2 GA tickets $24"), but only while `chk` is within 14 days and `until` hasn't passed. So
every Sunday:

1. Comedy clubs to check: the venues with the most upcoming `kind: "comedy"` shows (the Improvs in Irvine, Brea,
   Ontario, Corona and Hollywood, The Ice House, Laugh Factory, The Comedy Store, Comedy & Magic Club, The American
   Comedy Co., and any other comedy club we list). Skip theaters, arenas and casinos.
2. WebSearch `groupon <venue name> <city>`. Only use a `groupon.com/deals/...` page that is clearly for **that exact
   venue and location** (Groupon has Improvs in many states). Open it with WebFetch.
3. If the page shows a live, buyable deal, write
   `"<venue exactly as in events.json>": {"t": "2 GA tickets", "p": 24, "v": 50, "u": "<deal page>", "until": "YYYY-MM-DD" or null, "chk": "<today>", "fine": "Wed–Sun regular shows; 2-drink min; 21+"}`
   with `p` = the cheapest option's Groupon price for what `t` says, and `v` = its listed value. Copy the numbers from
   the page; never estimate them.
4. If a venue's deal is gone, sold out or expired, delete its entry. If you can't load the page today, leave the entry
   alone (it hides itself after 14 days).
5. Set `"checked"` to today. Keep the file small and valid JSON (`json.dumps(data, ensure_ascii=False, indent=1)`), and
   add it to the same "Daily refresh" commit. Mention it in the message, e.g. "Groupon: 3 comedy deals".

## Food spots from OpenStreetMap (every run, no extra tool calls)

The "Food near busy venues" workflow adds independent food spots near the busiest venues each Monday. They carry
`"src": "osm"`. If one of the venue agents happens to see that a `src: "osm"` spot has closed or is actually a
chain, set `"gone": 1` on it (don't delete it, so the weekly job doesn't add it back). Hours come from the Google
Places job; don't type hours in for these.

## Food & afters deals (Sundays and Wednesdays only, about 15 tool calls)

`afters.json` holds the food and afters spots. A spot can have a `deal`:

```json
"deal": {"t": "Happy hour: $5 drafts", "d": "Mon–Fri 4–7 PM", "until": "2027-01-31", "u": "https://…", "chk": "2026-11-12"}
```

- `t` what the deal is (short, at most 90 characters), `d` when it runs (optional), `until` the end date if the place
  gives one (optional), `u` the page where the place itself posts it, `chk` the day you last confirmed it.
- The app hides a deal after `until`, or 120 days after `chk` when there is no end date.

Each run:

1. Drop deals whose `until` has passed.
2. Re-check up to 6 existing deals with the oldest `chk`: open `u`. If the deal is still posted, set `chk` to today.
   If it's gone or changed, update it or remove it.
3. Look for up to 6 new deals at spots that don't have one yet, closest to the big venues first (Orange County, then
   Los Angeles, San Diego, Inland Empire, desert): happy hours, "show your ticket" specials, late-night menus, weekday
   bowling or arcade specials.
   - Only add a deal you can read on the place's **own website** (or its official page on a venue, mall, hotel or
     city tourism site). Never from Yelp, blogs, listicles, Groupon or review sites. Never guess prices or times.
   - Many chains post different deals per location: only use the page for that exact location.
4. Keep the file's layout: `JSON.stringify(data, null, 1).replace(/^ +/gm, "")` with Windows line endings (`\r\n`)
   and no newline at the end. Change nothing else in the file.
5. If you changed `afters.json`, bump the number in `fetch("afters.json?v=N")` in `night.js` by one, and add both files
   to the same "Daily refresh" commit. Mention the deals in the commit message, for example "2 deals checked, 1 added".

Deals the owner adds on the You page live in Supabase, not in this file. Leave those alone.

## Farmers markets & community series (Mondays only, about 8 tool calls)

`community.json` holds weekly farmers markets and street fairs (shown under Chill & community → "Markets & street
fairs") and `seasonal` summer series (shown as "Back next summer" until next year's dates are out). Each Monday:

1. Re-check the 4 `events` with the oldest `updatedAt`: WebSearch the market by name and city, then confirm day, hours
   and location on the market's, city's or tourism board's page. If it still runs as listed, set `updatedAt` to today.
   If the day, time or spot changed, fix it (coordinates from OpenStreetMap only). If it has closed, delete it.
   A market that only runs part of the year gets `recurrence.season` = `{"from": "10-01", "to": "05-31"}` (MM-DD, may wrap
   New Year); one that moves for the summer is two entries with opposite seasons (see Palm Springs).
2. For each `seasonal` entry: when next year's dates are announced on an official page, move it into `events.json` the
   usual way (one entry per dated show or a `recurrence`) and drop it from `seasonal`.
3. Same accuracy rules as shows: official pages first, no guessed times, and say in `note` when sources disagree.
4. Keep the layout (`json.dumps(data, ensure_ascii=False, indent=1)`). If you changed it, bump `community.json?v=N` in
   `app.js` and mention it in the "Daily refresh" commit, e.g. "Markets: 4 checked, 1 time fixed".

Food trucks (`c: "truck"`) and speakeasies (`c: "speak"`) live in `afters.json` with the other spots. Trucks carry `area` = `{"r": miles, "t": "where they usually park"}`:
the app shows a rough area, not an exact pin. Only add a truck when a source names its usual corner; never one that
roams a whole city. Put the year of the newest source in its tags when it's older than this year.

## Promoter lists (Insomniac and the like): never a placeholder venue

Insomniac's list and URLs say "los-angeles-ca", not the room. On Dec 12, 25 shows went in as "LA venue (see tickets)"
pinned to LA city hall: 16 were copies of shows we already listed at the Palladium, BMO, the Coliseum or Ace Mission,
and the rest showed fake drive times.
- Take the venue from the event page itself, or WebSearch `"<artist>" <date> Los Angeles venue`. Most Insomniac club
  nights are at the Hollywood Palladium, Avalon Hollywood, Exchange LA or Academy LA, but never assume: confirm per show.
- Before adding, look for the same date + artist at a real venue (Ticketmaster/AXS copies are common). If one exists,
  only swap its link to the Insomniac event page when the current link is a venue list or a Google search.
- No venue found: skip the show. Never write "see tickets" / "TBA" venues or a city-center pin. `tidy.py` step 5 drops
  placeholder copies of shows we already have and clears placeholder pins, but treat that as a safety net.

## New-show sweeps: platforms & civic calendars (every run, about 6 tool calls)

Most of our shows come from Ticketmaster and venue calendars, which miss DIY nights, club nights, pop-ups and free city
events. `venue-sources.json` → `sources` lists the wider sources (DICE, Resident Advisor, 19hz, Tixr/Posh, Eventbrite,
Bandsintown, LA Cultural Affairs, OC Parks). Each run:

1. Pick the **one** source with the oldest `lastChecked` (null = never, goes first). Skip Insomniac and Coachella here;
   they have their own handling (Insomniac: see "Promoter lists" below).
2. Same FETCH RULE as above: WebSearch for it (e.g. `dice.fm los angeles events this week`, `ra.co los angeles events`,
   `19hz socal listings`, `culture.lacity.gov events december`), then WebFetch only URLs from those results.
   **Event pages found on a list page count as "from a file", not from a search.**
   - On Dec 5 the Eventbrite OC list page loaded, but every event link taken from it was refused. That is a permission
     prompt nobody answers, so the sweep added 0.
   - For each event you want from a list page (Eventbrite, DICE, RA, Posh, Tixr, Luma), first WebSearch its exact
     title plus the platform and city, e.g. `"Sunday Funday Family Style Band" eventbrite Lighthouse`. Then WebFetch the
     event URL as it appears in **those** results.
   - If the event page isn't in the results, try one more search wording, then skip it. Never paste a link from the
     list page into WebFetch.
   - Budget: this costs one search per event, so pick the up-to-8 best candidates from the list page before searching.
3. Look at the next 30 days. Add at most **8** shows per run, Orange County first, then LA, then the rest. A show counts only if:
   - it's public and ticketed or free-and-open (no private parties, no "address sent after purchase" unless the area is named),
   - it's a real night out: music, comedy, dance, art, community. Skip webinars, networking mixers, classes, MLM, anything
     without a venue,
   - the date and time are confirmed on the **ticket seller's event page** (a DICE, RA, Tixr, Posh or Eventbrite event
     page counts) or the venue's own page. 19hz and Bandsintown are for *finding* only; never take a time or price from them.
4. Check events.json for the same venue + date first (including `tm-auto`); don't add duplicates.
5. If the show is at a venue that isn't in `venue-sources.json`, add the venue too (`lastChecked` null) so the venue sweep
   picks it up. Coordinates come only from the geocoder/OpenStreetMap, never typed in.
6. Set that source's `lastChecked` to today and put a short result in its `how`, e.g. "3 added (2 OC), 1 duplicate skipped".
7. In the FINISH line: "Sweep: DICE LA, 3 added".

New venues added on 2026-12-01 (The Smell, Permanent Records Roadhouse, Genghis Cohen, DiPiazza's, Sawdust, Great Park
Live, UCI Claire Trevor, CSUF Clayes) have `lastChecked` null, so the normal venue sweep reads them first. Genghis Cohen
may have closed: if its official site shows nothing current, set `listed` 0 and say so in `how`. Don't add any show from
before you've seen it on an official or ticket-seller page.

## Instagram inbox (every run, about 3 tool calls, skip if `ig-inbox.json` is missing or has no items)

`ig-inbox.json` is written each morning by the Instagram workflow (docs/instagram.md): recent posts from the accounts
in `ig-watch.json` that mention an upcoming date, with the dates, times and price it found in the caption.

- Only look at items with `status` "new" whose `listed` has at least one date set to null (not on the site yet).
- A post from the **venue's or promoter's own account** counts as an official page for that show. Add it only when
  the caption itself names the date and the place (the account's `venue`, or a venue named in the caption). Use the
  post's `permalink` as `url` unless a WebSearch finds a ticket page (Posh, Dice, RA, Eventbrite, the venue's site):
  then use that and its price. Set `"src": "instagram"`, `note` "Announced on Instagram (@handle)".
- Times and prices: only what the caption says. "Free before 10" is not a free show: leave `priceFrom` null and put
  the words in `priceNote`. No time in the caption: `time` empty.
- Can't tell what/where it is (teaser, recap, "save the date" with no venue): don't add it. Put it in the note for
  Luke as "IG: @handle <date> <permalink>".
- Write back each item's `status`: "added", "noted" or "not-a-show", so tomorrow's run skips it.
- FINISH line: "IG: N added, M noted".
