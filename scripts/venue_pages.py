#!/usr/bin/env python3
"""Re-check shows from the venues' own calendar pages, without Claude (runs in GitHub Actions twice a day).

Many venue and ticket-seller pages carry schema.org "Event" data for search engines (JSON-LD): name, start date and
time, sometimes the price and the event page. Live Nation venue pages, DICE venue pages, comedy.tickets and several
theaters do. This script reads that data from each venue's `calendar` page in venue-sources.json and, for shows we
already list at that venue:
- sets updatedAt = today (the show was seen on an official or primary-seller page today: the 14-day target counts it),
- fills a missing time (never overwrites one),
- fills a missing or resale price with the page's price (face value: these are primary sellers), and updates a price
  that came from this same seller when the page now shows a different one (a $5+ move is tracked like the refresh does),
- swaps a Google-search link for the event's own page.
It never adds, deletes or moves shows and never changes a title or date. A show that matches more than one listing,
or two of our shows matching one listing (early + late comedy sets), is skipped.

Polite by design: one request per calendar page, robots.txt honoured, a named user agent, at most MAX_PAGES pages.
Pages on sites listed in SKIP_HOSTS are resale or aggregator pages and are never used.
"""
import json, os, re, sys, time, urllib.parse, urllib.request, urllib.robotparser
from datetime import date, timedelta

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from tm_prices import title_ok, clock, norm   # same matching rules as the Ticketmaster job

PATH = sys.argv[1] if len(sys.argv) > 1 else "events.json"
VENUES = "venue-sources.json"
UA = "ShowShackBot/1.0 (+https://theshowshack.com; once or twice a day)"
MAX_PAGES = 150
HORIZON = 120
SKIP_HOSTS = ("gametime", "vividseats", "stubhub", "seatgeek", "tickpick", "songkick", "bandsintown", "americanarenas",
              "google.", "facebook.", "instagram.", "timeout.", "happeningnext", "danceus.org")
RESALE = {"gametime", "vividseats", "stubhub", "seatgeek", "tickpick", "ticketsmarter"}
SRC = (("livenation", "livenation"), ("dice.fm", "dice"), ("comedy.tickets", "comedy.tickets"), ("ticketmaster", "ticketmaster"),
       ("axs.com", "axs"), ("eventbrite", "eventbrite"), ("etix", "etix"), ("ticketweb", "ticketweb"), ("seetickets", "seetickets"))

_robots = {}
def allowed(url):
    p = urllib.parse.urlparse(url); base = f"{p.scheme}://{p.netloc}"
    if base not in _robots:
        rp = urllib.robotparser.RobotFileParser()
        try:
            req = urllib.request.Request(base + "/robots.txt", headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=15) as r: rp.parse(r.read(200_000).decode("utf8", "ignore").splitlines())
        except Exception:
            rp.parse([])   # no robots.txt (or unreachable): allowed
        _robots[base] = rp
    return _robots[base].can_fetch(UA, url)

def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "text/html"})
    with urllib.request.urlopen(req, timeout=25) as r:
        return r.read(4_000_000).decode("utf8", "ignore")

def walk(obj, out):
    if isinstance(obj, list):
        for x in obj: walk(x, out)
    elif isinstance(obj, dict):
        t = obj.get("@type"); t = t if isinstance(t, list) else [t]
        if any(isinstance(x, str) and x.endswith("Event") for x in t) and obj.get("startDate"): out.append(obj)
        for k in ("@graph", "itemListElement", "item", "subEvent", "event", "events"):
            if k in obj: walk(obj[k], out)

def ld_events(html):
    out = []
    for m in re.finditer(r"<script[^>]*application/ld\+json[^>]*>(.*?)</script>", html, re.S | re.I):
        try: walk(json.loads(m.group(1).strip()), out)
        except Exception: pass
    return out

def price_of(ev):
    offers = ev.get("offers"); offers = offers if isinstance(offers, list) else [offers] if offers else []
    ps = []
    for o in offers:
        if not isinstance(o, dict) or (o.get("priceCurrency") or "USD") != "USD": continue
        for k in ("lowPrice", "price"):
            try:
                v = float(str(o.get(k)).replace("$", "").replace(",", ""))
                if v > 0: ps.append(v)
            except (TypeError, ValueError): pass
    return round(min(ps)) if ps else None

def listing(ev):
    sd = str(ev.get("startDate") or "")
    perf = ev.get("performer") or []; perf = perf if isinstance(perf, list) else [perf]
    t = sd[11:16] if len(sd) >= 16 and sd[10] == "T" else None
    return {"name": str(ev.get("name") or ""), "artists": [str(p.get("name") or "") for p in perf if isinstance(p, dict)],
            "date": sd[:10], "time": None if t in (None, "00:00") else t, "price": price_of(ev),
            "url": ev.get("url") if isinstance(ev.get("url"), str) and ev.get("url", "").startswith("http") else None}

def src_of(url):
    h = urllib.parse.urlparse(url).netloc.lower()
    for k, v in SRC:
        if k in h: return v
    return h.removeprefix("www.")

def main():
    today = date.today(); end = (today + timedelta(days=HORIZON)).isoformat()
    data = json.load(open(PATH)); venues = json.load(open(VENUES))["venues"]
    by_venue = {}
    for e in data["events"]:
        s = e.get("start") or ""
        if s and today.isoformat() <= s <= end and e.get("status") != "cancelled" and not e.get("recurrence"):
            by_venue.setdefault(norm(e.get("venue")), []).append(e)
    pages = [(v["name"], v["calendar"]) for v in venues
             if str(v.get("calendar") or "").startswith("http") and not any(s in v["calendar"] for s in SKIP_HOSTS)
             and by_venue.get(norm(v["name"]))]
    n = {"pages": 0, "with_data": 0, "seen": 0, "times": 0, "prices": 0, "links": 0, "blocked": 0}
    for name, url in pages[:MAX_PAGES]:
        if not allowed(url): n["blocked"] += 1; continue
        try: html = fetch(url)
        except Exception as ex: print(f"  ✗ {name}: {str(ex)[:80]}"); continue
        n["pages"] += 1; time.sleep(1)
        ls = [listing(x) for x in ld_events(html)]
        ls = [l for l in ls if l["date"] and l["name"]]
        if not ls: continue
        n["with_data"] += 1
        ours = by_venue.get(norm(name), [])
        pairs, used = [], {}
        for e in ours:
            c = [l for l in ls if l["date"] == e["start"] and title_ok(e, l)]
            if len(c) > 1 and e.get("time"):   # early + late sets: let the time decide
                c = [l for l in c if l["time"] and clock(l["time"]) and clock(l["time"]) in str(e["time"])]
            if len(c) == 1: pairs.append((e, c[0])); used[id(c[0])] = used.get(id(c[0]), 0) + 1
        src = src_of(url); seen = 0
        for e, l in pairs:
            if used[id(l)] > 1: continue
            e["updatedAt"] = today.isoformat(); seen += 1
            if not e.get("time") and l["time"] and clock(l["time"]): e["time"] = clock(l["time"]); n["times"] += 1
            p, old, osrc = l["price"], e.get("priceFrom"), str(e.get("priceSrc") or "").lower()
            if p and not e.get("priceNote") and (old is None or osrc in RESALE or (osrc == src and old != p)):
                if osrc == src and isinstance(old, (int, float)) and abs(old - p) >= 5:   # a real move: same seller, $5+
                    e["priceWas"], e["priceChangedAt"] = old, today.isoformat()
                e.update(priceFrom=p, priceEst=False, priceAsOf=today.isoformat(), priceSrc=src); n["prices"] += 1
                if e.get("priceTo") is not None and e["priceTo"] < p: e["priceTo"] = None
            if "google.com/search" in (e.get("url") or "") and l["url"]: e["url"] = l["url"]; n["links"] += 1
        n["seen"] += seen
        print(f"  {name}: {len(ls)} listings on the page, {seen} of our {len(ours)} shows seen")
    data["vpNote"] = (f"Venue pages: {n['pages']} read ({n['with_data']} with event data, {n['blocked']} blocked by robots.txt), "
                      f"{n['seen']} shows re-checked, {n['times']} times, {n['prices']} prices, {n['links']} links filled.")
    print(data["vpNote"])
    with open(PATH, "w") as f: json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    return 0

if __name__ == "__main__":
    sys.exit(main())
