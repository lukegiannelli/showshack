# Where the Show Shack's data comes from, and whether we can earn from it

**Status:** audit by Claude, December 5, 2026; new sources added December 29, 2026. **This is not legal advice.** It's a map of every outside source, what its
terms seem to say about commercial use, and what to settle before any money (affiliate links, donations tied to the app)
comes in. Have a lawyer check the 🔴 and 🟡 rows before turning on affiliate links.

**Direction (decided Dec 5, 2026):** free, public, privacy-first. No ads, no selling or sharing people's data. Affiliate
ticket links are the goal once there are real users (see the pinned issue), clearly labelled "paid link".

## Summary

| Source | What we use | Today (free, no money) | Once we earn | Fix before earning |
|---|---|---|---|---|
| **Ticketmaster Discovery API** (`scripts/tm_prices.py`) | ~1,270 shows added automatically, prices, on-sale dates, start times | 🟡 Their terms bar revenue "except as set forth"; we don't earn, so likely fine | 🔴 Revenue from API data needs one of their exceptions; their FAQ points affiliates to wrapping links in **Impact** tracking | Join the Ticketmaster affiliate program **through Impact**, wrap TM links as their terms require, read the full Developer Terms. Don't build anything that "replaces" Ticketmaster's own experience |
| **Venue websites, Songkick, Gametime, Vivid Seats, TickPick, etc.** (read by the daily refresh) | Date, time, venue, price, link to the official page | 🟢 Bare facts (who, when, where, price) are generally not protected by copyright (Feist, 1991). We read public pages without logging in and link back | 🟡 Some sites' terms forbid automated reading or commercial use; breaking site terms is a *contract* risk (hiQ v. LinkedIn: LinkedIn won on contract) | Keep copying **facts only** (no descriptions, photos or reviews), keep linking to the source, honor robots.txt and any "no automated access" terms, prefer each venue's own page |
| **Google Places API** (`scripts/places_hours.py` → `afters.json`) | Opening hours, Google's price-per-person range, place IDs | 🟡 Google limits what may be stored (place IDs may be cached; other content has limits) and restricts showing some Google content on **non-Google maps**, and we use an OpenStreetMap map | 🟡 Same rules, money or not | Have someone read the current Places policies: storing hours long-term and showing them next to an OSM map may not be allowed. Options: refresh instead of store, show Google attribution, or move hours to OpenStreetMap / venue sites |
| **Google Routes API** (`google.js`, drive times) | Drive time between stops | 🟡 Possible non-Google-map restriction (confirmed for Directions/Distance Matrix in older terms; not confirmed for Routes) | 🟡 Same | Check the current Routes terms; the OSRM fallback already exists |
| **OpenStreetMap** (map tiles, `osm_pool.py`, Overpass, Nominatim) | The map, spots and places, geocoding a start point | 🟢 Commercial use allowed under **ODbL** with attribution. The map already shows "© OpenStreetMap contributors" | 🟢 Same | Keep attribution. Data we build from OSM (in a public repo) must stay under ODbL. Nominatim: user-triggered and moderate only, no bulk; the free tile server has its own usage policy |
| **OSRM demo server** (fallback drive times) | Drive time when Google isn't used | 🟡 A community demo server, not meant for heavy production use (policy not confirmed) | 🟡 | Fine at tiny scale; move to a paid router if traffic grows |
| **US National Weather Service** (api.weather.gov) | Forecast for outdoor shows and nights | 🟢 US government data, public domain, free | 🟢 Commercial use fine | Done: replaces Open-Meteo, whose free plan is non-commercial. Covers about 7 days, not 10 |
| **TheAudioDB** (`scripts/logos.py`, artist logos) | Logos on concert cards | 🟡 Sources disagree on commercial use; the logos themselves are artists' trademarks and artwork, uploaded by the community | 🔴 Unclear | Before earning: get written OK from TheAudioDB **or** drop logos (cards work without them) |
| **Instagram** (`scripts/ig_watch.py`, Meta Business Discovery API) | Show announcements from venue / promoter Business accounts, reviewed before anything is added | 🟢 Uses Meta's official API, not scraping | 🟡 Meta Platform Terms apply to commercial use | Read Meta's Platform Terms before earning; keep it as an inbox, not republishing posts |
| **Groupon** (comedy deals) | Deal titles and prices linked to Groupon | 🟢 Facts plus a link | 🟡 Could become a Groupon affiliate link | Same as other affiliate links: label "paid link" |
| **SeatGeek API** (`scripts/sg_check.py`) | Nothing yet: no key is set | 🔴 Search excerpts of their terms bar showing other sellers' listings beside theirs and passing the data on (we couldn't open the terms page) | 🔴 Same | Written OK from SeatGeek before adding a key |
| **Venue calendar feeds** (`scripts/ingest.py`) | Show, date, time, link from about 110 venues' own calendars | 🟢 Facts, published by the venue for calendars to read | 🟡 A site's terms may still limit automated reading | Same as venue websites above |
| **People's own data** (passport, nights, friends) | Everything in the app | 🟢 Privacy page covers it | 🟢 Never sold or shared; affiliate networks only see a click after someone taps a ticket link | Add an affiliate line to the privacy page when links go live |

🟢 fine as far as this audit can tell · 🟡 needs a closer read or a small change · 🔴 must be fixed or cleared before earning

## Before turning on affiliate links (checklist)

1. **Ticketmaster:** join via Impact; read the Developer Terms of Use and the affiliate terms; wrap TM links exactly as required.
2. ~~**Weather:** switch to the National Weather Service~~ Done.
3. **Artist logos:** written permission from TheAudioDB, or remove logos.
4. **Google Places / Routes:** confirm storing hours and showing them with an OSM map is allowed; change it if not.
5. **Scraped sources:** list each site's terms and robots.txt; drop any that forbid automated or commercial use; facts only.
6. **App:** "paid link" next to every affiliate link (FTC); a privacy-page line on affiliate tracking.
7. **Taxes and structure:** affiliate income is taxable from the first dollar (platforms file a 1099 at $2,000+ for 2026).
   If the Shack is run under Hivemind808 (501(c)(3)), ask an accountant whether it's unrelated business income.
8. **A lawyer reads this file** and signs off on the 🔴 and 🟡 rows.

## Sources (checked Dec 5, 2026)

- Ticketmaster Developer [General Terms of Use](https://developer.ticketmaster.com/support/terms-of-use/), [FAQ](https://developer.ticketmaster.com/support/faq/), [affiliate sign-up](https://developer.ticketmaster.com/partners/distribution-partners/affiliate-sign-up)
- Google Maps Platform [Service Specific Terms](https://cloud.google.com/maps-platform/terms/maps-service-terms) (and [archived 2025 versions](https://cloud.google.com/archive/maps-platform/terms/maps-service-terms-20250604))
- Open-Meteo [Terms](https://open-meteo.com/en/terms), [pricing](https://open-meteo.com/en/pricing)
- OpenStreetMap [Copyright and License](https://www.openstreetmap.org/copyright), [Licence and Legal FAQ](https://osmfoundation.org/wiki/Licence_and_Legal_FAQ), [Nominatim usage policy](https://operations.osmfoundation.org/policies/nominatim/)
- hiQ v. LinkedIn: [overview](https://en.wikipedia.org/wiki/HiQ_Labs_v._LinkedIn), [Troutman on the Ninth Circuit ruling](https://www.troutman.com/insights/ninth-circuit-provides-guidance-on-web-scraping.html)
- TheAudioDB: no official terms found online; [third-party summary](https://whatsnowplaying.github.io/whats-now-playing/dev/extras/theaudiodb/)
- FTC [Endorsement Guides](https://www.federalregister.gov/documents/2023/07/26/2023-14795/guides-concerning-the-use-of-endorsements-and-testimonials-in-advertising) and [FAQs](https://www.ftc.gov/system/files/documents/plain-language/pdf-0205-endorsement-guides-faqs_0.pdf)
- IRS [1099-MISC/NEC instructions (2026)](https://www.irs.gov/pub/irs-prior/i1099mec--2026.pdf)
