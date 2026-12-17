# Sites the Shack reads, and the accuracy plan

Written Dec 6, 2026.

## Why a list of sites doesn't stop the "allow?" prompts

There are three different gates. Only one of them is a "list of sites":

| Gate | What it blocks | Can Luke pre-approve it? |
|---|---|---|
| WebFetch permission (`.claude/settings.json`) | Claude opening a page | Already done: `"WebFetch"` is allowed for every site |
| WebFetch link check ("PROVENANCE_REQUIRED") | Opening a URL Claude didn't get from a search result or from Luke | **No.** It's a safety check, not a setting. The fix is "search first, then open a link from the results" (scripts/refresh-extra.md) |
| Container network allowlist (environment "showshack") | `curl` / Python scripts run inside the session | Yes, host by host. Only matters for scripts, not WebFetch |

The Songkick prompt is almost certainly the middle one: a Songkick URL came from a file or a page, not a search.
Approving it once doesn't carry over. So the real cure is fewer page reads, more APIs (see the plan below).

## The sites (by how much they matter)

**Ticket sellers (prices, times, links):** ticketmaster.com, livenation.com, axs.com, ticketweb.com, etix.com,
seetickets.us, eventbrite.com, dice.fm, ra.co, tixr.com, posh.vip, universe.com, yapsody.com, prekindle.com,
comedy.tickets, todaytix.com, lu.ma, humanitix.com

**Resale (price fallback only):** gametime.co, vividseats.com, seatgeek.com, tickpick.com, stubhub.com

**Finding shows only (never the source of a date/time/price):** songkick.com, bandsintown.com, 19hz.info,
americanarenas.com, discotech.me, meetup.com, salsavida.com, swingdance.la, countrydancingtonight.com,
ecstaticdance.org, openmikes.org

**Venues with the most misses right now (next 14 days):** The Groundlings (groundlings.com), Walt Disney Concert
Hall (laphil.com), The Casbah, Hollywood Pantages (broadwayinhollywood.com), The Roxy, The Wiltern, Belly Up
(bellyup.com), Blue Note LA (bluenotejazz.com)

**Civic / community:** culture.lacity.gov, ocparks.com, grandparkla.org, coastkeeper.org, healthebay.org,
city tourism sites (visitpalmsprings.com, visitlongbeach.com, surfcityusa.com, …)

**Food & afters:** each spot's own site (hours come from Google Places, not page reads)

The full venue list, with each venue's calendar, is `venue-sources.json` (253 venues, 114 sites).

## Accuracy: where we are (Dec 7)

`python3 scripts/accuracy.py`: **next 14 days: 194 / 712 on target (27%).** Misses: 270 not seen in 48h, 195 resale
price, 193 no price, 42 Google-search link, 30 no time. Further out: 64% checked this week.

Food & afters: 264 spots. 213 get hours from Google Places, which also marks closures daily (free tier, capped at 900
calls a month in `scripts/places_hours.py`). 33 beaches and stargazing spots have hand-typed hours that were never
re-checked. User reports: 0 ever (reporting needs sign-in, and there is 1 signed-up account).

"On target" is freshness (checked recently, fields filled). It is not proof the facts are right. The weekly audit
below adds a real "% correct" number.

## What's running now (free: Claude plan usage + GitHub Actions only)

| When | Job | Fixes |
|---|---|---|
| Daily 5:38 AM | Daily refresh (existing) | New shows, 50 venues, extras |
| Daily ~8 AM | Ticketmaster Action (existing) + **SeatGeek pass (new, needs free key)** | TM prices/times; SeatGeek fills missing times, prices, Google links |
| Daily 2:47 PM | **14-day accuracy pass (new scheduled task)** | 30 worst venues for the next 14 days: re-seen, times, face prices, links |
| Mon 7:13 PM | **Weekly audit (new scheduled task)** | 25 random shows checked against official pages = true % correct; 8 beach/stargazing hours on the first Monday |

SeatGeek setup (Luke, 3 minutes, free): seatgeek.com/account/develop → create an app → copy the Client ID → GitHub
repo Settings → Secrets → Actions → new secret `SEATGEEK_CLIENT_ID`. Without it the step does nothing.
SeatGeek prices are mostly resale, so they fill "no price" but don't count as on target.

## Dec 17 rework: core and outer ring, cheaper Claude runs

Luke kept the 120-mile radius and split it (`scripts/rings.py`):

| Ring | Where | Who checks | How often |
|---|---|---|---|
| Core | Orange County + Long Beach (~720 upcoming shows, 55 venues) | Code (venue feeds + Ticketmaster) and Claude | Every day; next 14 days seen in 48h |
| Outer | The rest of the 120 miles (~2,300 shows, 155 venues) | Code daily; Claude only for what code can't confirm | Claude Mon + Thu; next 14 days seen in 4 days |

- A Ticketmaster match now counts as "seen" (`scripts/tm_prices.py` sets `updatedAt`). It matches ~2,280 shows a day
  for free, so most of the checking moved from Claude to code.
- New outer-ring shows come only from Ticketmaster and venue feeds. Sweeps, Instagram and promoter lists are core only.
- Claude runs: 5:38 AM refresh reads core venues daily, outer on Mon/Thu; the 2:47 PM pass is core only, next 7 days;
  the Monday audit reads "Link broken?" reports first. Prompts: see the thread report of Dec 17.

## Plan A: 95% of the next 14 days (free)

Math: ~712 shows in 14 days across ~120 venues. 48-hour freshness means every venue with a show in the window gets
read every other day: ~60 venue reads a day. Today: ~15 (morning run) + 30 (afternoon pass) = ~45.

1. **Week 1:** let the afternoon pass run. Expect "unchecked" to fall fastest. Watch the FINISH lines for
   "fetch blocked" venues.
2. **Week 1:** add the SeatGeek key. Expect "no time" and "Google link" near zero, "no price" down.
3. **Week 2: venue feeds, no WebFetch.** Many venue sites publish a calendar feed (iCal, or WordPress "The Events
   Calendar" JSON). A GitHub Action can read those every few hours with no permission prompts. Start with the
   worst-venue list. This is the step that makes 95% hold without more Claude runs.
4. **Week 2: resale → face price (195 shows).** Mostly small rooms on AXS / DICE / See Tickets / Eventbrite. The
   afternoon pass already swaps them when it sees the face price. If it stalls, give that pass its own 10 minutes.
5. **Week 3:** if still under 95%, raise the afternoon pass to 45 venues, or add a third short run. All plan usage.
6. **Truth check:** the weekly audit's "% correct" should track freshness. If freshness is 95% but truth is 80%,
   the problem is our sources, not our speed. Fix sources first.

## Plan B: all shows, hyper-accurate (costs money)

Only after Plan A holds. Prices checked Dec 7, 2026; confirm before buying anything.

| Option | Cost | What it buys | Verdict |
|---|---|---|---|
| Venue calendar feeds + venue partnerships ("send us your calendar") | Free, your time | First-party data, same as DICE/Ticketmaster have | **Do first** |
| JamBase Data API | $600/mo Startup ($500/mo yearly); free tier is non-commercial, 1,000 calls/mo | 60+ sources merged, stable IDs, concerts only | Coverage, not truth. Only if music gaps show up in the audit |
| Ticketmaster higher quota | Free, by request | More calls if 5,000/day ever runs out | Ask when needed |
| A paid human checker (part-time, calls/emails venues) | Your rate | Catches what no page shows (cancellations, private rentals) | Best truth per dollar at small scale |
| Bigger Claude plan | Plan price | More/longer runs | Only if runs hit limits |

Avoid: paid scrapers of Eventbrite/SeatGeek (Apify etc.). Likely against those sites' terms.

## How others do it (no one publishes an accuracy rate)

| App | Where its data comes from | Accuracy, honestly |
|---|---|---|
| **Ticketmaster, DICE, Eventbrite, AXS** | They sell the tickets: first-party | Near-certain for their own events. Eventbrite: organizer-typed, spammy |
| **Resident Advisor** | Promoters submit; a human team approves each event (~24h); electronic only | High for what's there; many "secret location" listings |
| **Bandsintown** | Auto-imports from Ticketmaster, AXS, Eventbrite, See Tickets, promoters + artists; imports can go live without review | Wide coverage, uneven; Trustpilot 2/5 (59 reviews, not an accuracy measure) |
| **Songkick** | Aggregates 100+ sources; locks high-profile events | Admits errors "slip through"; wrong dates have spread to Spotify/Plex |
| **JamBase** | 60+ sources + artist/venue self-service; says "sourced, not scraped" | Claims verification; no independent audit |
| **The Shack** | Venue pages + Ticketmaster API, verified by Claude daily | Strictest stated bar (face price, seen in 48h), but only 27% meet it today |

The lesson: the accurate ones are first-party (they are the source). Aggregators trade accuracy for coverage. The Shack can't
be first-party for most shows, so its edge has to be checking against first-party pages, plus things nobody else
covers well: face prices, community nights, food and afters near the venue.

Sources: Bandsintown help (event sources, imported events), Songkick support ("Where does Songkick get its listings
from"), JamBase data/pricing pages, RA support ("Submitting events"), Ticketmaster Discovery API docs (5,000
calls/day), SeatGeek API terms (updated Mar 17, 2025), Eventbrite API group (event search shut down 2019–2020).
