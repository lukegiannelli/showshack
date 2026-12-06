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

## Accuracy: where we are (Dec 6)

`python3 scripts/accuracy.py`:

- **Shows, next 14 days: 194 / 712 on target (27%).** Misses: 270 not seen in 48h, 195 resale price, 193 no
  price, 42 Google-search link, 30 no time.
- Shows further out: 64% checked this week.
- Food & afters: 264 spots; 213 have hours from Google Places, which also flags closed spots daily. 51 have no
  Google hours. Deals: 12, re-checked twice a week.

"100%" isn't a real target: venues change things after we read them. A target we can hold: **95% of the next 14
days on target, every day.**

## The plan, biggest lever first

1. **The daily run is too short.** Dec 6 run: ~10 minutes, 15 of 50 venues read. Unchecked shows (270) are just
   throughput. Fix: a second daily run that does only the 14-day list (`accuracy.py` worst venues), nothing else.
2. **APIs over page reads.** GitHub Actions don't hit permission prompts. Ticketmaster already prices 868 shows this
   way. Next candidate: SeatGeek's public API (free client id, Luke signs up himself) for prices and times at
   venues Ticketmaster doesn't sell. Check terms before relying on it.
3. **Resale → face price (195 shows).** Most are small rooms on AXS, DICE, See Tickets, Eventbrite. Those event
   pages count as official; the 14-day pass already swaps them when it reads the page.
4. **Times and links (72 shows).** Small, steady: already capped per run in refresh-extra.md.
5. **Food:** get Google IDs for the 51 spots without one (Places budget allows it), so hours and closures stay
   automatic.
6. **Users as the last mile.** The error-report button already exists. Every report is a free check: review them
   weekly and turn repeat problems into rules.
