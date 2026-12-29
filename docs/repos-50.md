# 50 GitHub repos for The Show Shack

Checked against GitHub on 2026-12-29: all exist, none are archived. Judged from their descriptions and what our code does;
none have been installed or tested here. You need about six. The rest are for when a specific problem shows up.

## Do these first

1. **[zizmorcore/zizmor](https://github.com/zizmorcore/zizmor)** (7.4k stars, MIT): Security scan for GitHub Actions. This repo is public, and its workflows hold a deploy key that can push past the main rules.
2. **[gitleaks/gitleaks](https://github.com/gitleaks/gitleaks)** (32k stars, MIT): Blocks a commit that contains a secret key. Cheap insurance before Instagram tokens arrive.
3. **[rapidfuzz/RapidFuzz](https://github.com/rapidfuzz/RapidFuzz)** (4.3k stars, MIT): Better fuzzy title/venue matching, for duplicates like the Segerstrom Hall / Concert Hall ones.
4. **[python-jsonschema/jsonschema](https://github.com/python-jsonschema/jsonschema)** (5.0k stars, MIT): Rejects a malformed events.json before it goes live.
5. **[OAnt/event-parser](https://github.com/OAnt/event-parser)** (0 stars, Apache-2.0): Reads concert flyers from the official Instagram API and pulls out date, venue and artists. Zero stars, so copy the idea, not the code.
6. **[RapidAI/RapidOCR](https://github.com/RapidAI/RapidOCR)** (9.0k stars, Apache-2.0): Reads flyer text in a GitHub Action. Our Instagram script reads captions only and misses dates that are just in the picture.

## Instagram posting and flyers

7. **[adelaidasofia/instagram-mcp](https://github.com/adelaidasofia/instagram-mcp)** (25 stars, MIT): Lets Claude use the official Instagram API to read, publish and see stats. Small project: review the code before giving it a token.
8. **[gitroomhq/postiz-app](https://github.com/gitroomhq/postiz-app)** (45k stars, AGPL-3.0): Self-hosted social scheduler. Overkill until posting by hand gets old; needs a server.
9. **[fbsamples/reels_publishing_apis](https://github.com/fbsamples/reels_publishing_apis)** (79 stars, custom license, check first): Meta's own sample for publishing Reels.
10. **[vercel/satori](https://github.com/vercel/satori)** (14k stars, MPL-2.0): Turns HTML/CSS into an image: automatic 'This weekend in OC' cards.
11. **[thx/resvg-js](https://github.com/thx/resvg-js)** (2.0k stars, MPL-2.0): Turns Satori's SVG into PNG (Instagram then needs JPEG).
12. **[simonw/shot-scraper](https://github.com/simonw/shot-scraper)** (2.7k stars, Apache-2.0): Scheduled screenshots. A simpler route to the same cards from a page we already have.
13. **[bubkoo/html-to-image](https://github.com/bubkoo/html-to-image)** (7.3k stars, MIT): Share-as-image button inside the app.
14. **[Katya-Belya/insta_scraper](https://github.com/Katya-Belya/insta_scraper)** (2 stars, MIT): Flyer image cleanup before reading dates. Useful as a reference; it does not read Instagram itself.
15. **[PaddlePaddle/PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR)** (95k stars, Apache-2.0): Heavier flyer reader. Try only if RapidOCR struggles with stylized fonts.
16. **[naptha/tesseract.js](https://github.com/naptha/tesseract.js)** (39k stars, Apache-2.0): Already used by the flyer button (5.1.1). Check whether a newer version reads better.
17. **[cozmo/jsQR](https://github.com/cozmo/jsQR)** (4.1k stars, Apache-2.0): Reads the QR code on a flyer, which is often the ticket link.
18. **[kozakdenys/qr-code-styling](https://github.com/kozakdenys/qr-code-styling)** (3.0k stars, MIT): Branded QR codes for posters and stickers.

## Getting more shows, more accurately

19. **[scrapinghub/extruct](https://github.com/scrapinghub/extruct)** (996 stars, BSD-3): Pulls event data from page markup in more formats than our JSON-LD reader.
20. **[scrapinghub/dateparser](https://github.com/scrapinghub/dateparser)** (2.9k stars, BSD-3): Reads messy dates. Can guess wrong, so it needs our 'never guess' checks around it.
21. **[wanasit/chrono](https://github.com/wanasit/chrono)** (5.3k stars, MIT): Same job in the browser, for the flyer form.
22. **[scrapinghub/price-parser](https://github.com/scrapinghub/price-parser)** (355 stars, BSD-3): Pulls a price out of messy text.
23. **[PyCalendar/icalendar](https://github.com/PyCalendar/icalendar)** (1.2k stars, BSD-2): Sturdier calendar-feed reader than our own.
24. **[PyCalendar/recurring-ical-events](https://github.com/PyCalendar/recurring-ical-events)** (123 stars, LGPL-3.0): Expands 'every Tuesday' feeds into dates.
25. **[rushter/selectolax](https://github.com/rushter/selectolax)** (1.7k stars, MIT): Fast HTML reading for venue pages that need custom rules.
26. **[City-Bureau/city-scrapers](https://github.com/City-Bureau/city-scrapers)** (381 stars, MIT): Good model for organizing many small site readers with tests.
27. **[h0lg/FOMOcal](https://github.com/h0lg/FOMOcal)** (1 stars, MIT): Per-venue scraping recipes. Same problem as ours; ideas only.
28. **[moj-analytical-services/splink](https://github.com/moj-analytical-services/splink)** (2.7k stars, MIT): Serious duplicate matching. Only if RapidFuzz isn't enough.
29. **[adamchainz/time-machine](https://github.com/adamchainz/time-machine)** (1.0k stars, MIT): Tests date logic such as New Year and after-midnight shows.
30. **[arcward/ticketpy](https://github.com/arcward/ticketpy)** (29 stars, MIT): Ticketmaster wrapper. We already call it directly; reference only.

## Maps and places

31. **[Leaflet/Leaflet.markercluster](https://github.com/Leaflet/Leaflet.markercluster)** (4.2k stars, MIT): Standard Leaflet pin grouping. We have our own; swap only if ours misbehaves.
32. **[mapbox/supercluster](https://github.com/mapbox/supercluster)** (2.4k stars, ISC): Faster grouping if the map gets slow.
33. **[domoritz/leaflet-locatecontrol](https://github.com/domoritz/leaflet-locatecontrol)** (878 stars, MIT): A proven 'where am I' button.
34. **[protomaps/PMTiles](https://github.com/protomaps/PMTiles)** (3.3k stars, custom license, check first): Host our own map as one file, with no map provider.
35. **[komoot/photon](https://github.com/komoot/photon)** (3.3k stars, Apache-2.0): Free address search from OpenStreetMap.
36. **[tyrasd/overpass-turbo](https://github.com/tyrasd/overpass-turbo)** (1.3k stars, custom license, check first): Test OpenStreetMap searches for markets, venues and food.
37. **[opentripplanner/OpenTripPlanner](https://github.com/opentripplanner/OpenTripPlanner)** (2.8k stars, custom license, check first): Transit directions. Fits the eco mission but needs a server: later.

## App speed and feel

38. **[lucaong/minisearch](https://github.com/lucaong/minisearch)** (6.3k stars, MIT): Typo-tolerant search in a small file.
39. **[leeoniya/uFuzzy](https://github.com/leeoniya/uFuzzy)** (3.1k stars, MIT): Even smaller alternative to MiniSearch. Pick one.
40. **[GoogleChrome/web-vitals](https://github.com/GoogleChrome/web-vitals)** (8.7k stars, Apache-2.0): Measures real loading speed on people's phones.
41. **[GoogleChrome/lighthouse-ci](https://github.com/GoogleChrome/lighthouse-ci)** (7.2k stars, Apache-2.0): Flags a pull request that makes the site slower.
42. **[jakearchibald/idb](https://github.com/jakearchibald/idb)** (7.5k stars, ISC): Better on-phone storage for the 2.2 MB show list.
43. **[GoogleChrome/workbox](https://github.com/GoogleChrome/workbox)** (13k stars, MIT): Offline caching toolkit. Our sw.js is small and fine; learn from it, don't switch.

## Checks and upkeep

44. **[rhysd/actionlint](https://github.com/rhysd/actionlint)** (4.5k stars, MIT): Catches mistakes in workflow files.
45. **[lycheeverse/lychee](https://github.com/lycheeverse/lychee)** (4.3k stars, Apache-2.0): Finds dead links. Ticket sellers block bots, so aim it at venue sites.
46. **[supabase/agent-skills](https://github.com/supabase/agent-skills)** (3.3k stars, MIT): Supabase's security and database guidance for Claude.
47. **[simonw/git-history](https://github.com/simonw/git-history)** (228 stars, Apache-2.0): Turns our events.json history into price-over-time data we already have.
48. **[arp242/goatcounter](https://github.com/arp242/goatcounter)** (6.3k stars, custom license, check first): Simple, private visitor counts. Would show whether Instagram brings anyone.

## For Hivemind808, not this site

49. **[HiEventsDev/Hi.Events](https://github.com/HiEventsDev/Hi.Events)** (4.2k stars, custom license, check first): Run your own ticketing for your own events.
50. **[lesion/gancio](https://github.com/lesion/gancio)** (55 stars, AGPL-3.0): Shared community calendar that anyone can post to. Closest in spirit to what you're building.

## Avoid

- **instaloader/instaloader** and **subzeroid/instagrapi**: popular Instagram tools, but they skip the official API. They break
  Instagram's terms and can get the account banned.
- **niklasvh/html2canvas**, **olivernn/lunr.js**, **nwcell/ics.js**: no updates since 2024.
