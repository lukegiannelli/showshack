#!/usr/bin/env python3
"""Fill gaps on events.json from SeatGeek's free API (runs in GitHub Actions, after the Ticketmaster job).

Needs the repo secret SEATGEEK_CLIENT_ID (free, from seatgeek.com/account/develop). Without it, it does nothing.
No scraping, no WebFetch, so no permission prompts.

What it does, for shows in the next 60 days that Ticketmaster doesn't sell (no tmId):
- Missing time  -> SeatGeek's start time, unless SeatGeek marks the time TBD.
- Missing price -> SeatGeek's lowest listed price, priceSrc "seatgeek". SeatGeek is mostly resale, so
  accuracy.py still counts it as a resale miss: a price people can actually pay beats "no price", and the
  daily refresh swaps it for the face price when it reads the venue's own page.
- Google-search link -> the SeatGeek event page (a real page where tickets are sold).
It never changes a show's date, title or venue, never overwrites a price or time we already have, and never
touches updatedAt (that date means "we saw it on the official page", and this isn't that).
Matching reuses tm_prices.py: same date AND same venue AND title/artist match, or it's skipped.
"""
import json, os, sys, time, urllib.parse, urllib.request
from datetime import date, timedelta

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from tm_prices import norm, title_ok, same_venue, clock   # same matching rules as the Ticketmaster job

KEY = os.environ.get("SEATGEEK_CLIENT_ID", "").strip()
PATH = sys.argv[1] if len(sys.argv) > 1 else "events.json"
API = "https://api.seatgeek.com/2/events"
LAT, LON, RANGE = 33.7455, -117.8677, "125mi"   # Santa Ana, same scope as the app
HORIZON = 60
PER_PAGE = 100
MAX_PAGES = 80   # hard stop: at most 80 calls a run


def get(params, tries=4):
    url = API + "?" + urllib.parse.urlencode({**params, "client_id": KEY})
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "show-shack-bot"}), timeout=30) as r:
                return json.load(r)
        except Exception as e:
            if i == tries - 1: raise
            time.sleep(2 * (i + 1))


def fetch_all(today):
    out, page = [], 1
    while page <= MAX_PAGES:
        j = get({"lat": LAT, "lon": LON, "range": RANGE, "per_page": PER_PAGE, "page": page, "sort": "datetime_local.asc",
                 "datetime_local.gte": today.isoformat(), "datetime_local.lte": (today + timedelta(days=HORIZON)).isoformat()})
        evs = j.get("events") or []
        for x in evs:
            v = x.get("venue") or {}
            out.append({"id": x.get("id"), "name": x.get("title") or "", "artists": [p.get("name") or "" for p in x.get("performers") or []],
                        "date": (x.get("datetime_local") or "")[:10], "time": None if x.get("time_tbd") or x.get("date_tbd") else (x.get("datetime_local") or "")[11:16],
                        "venue": v.get("name") or "", "city": v.get("city") or "", "low": (x.get("stats") or {}).get("lowest_price"), "url": x.get("url")})
        total = (j.get("meta") or {}).get("total") or 0
        if not evs or page * PER_PAGE >= total: break
        page += 1; time.sleep(0.3)
    return out, page


def apply(data, sg, today):
    by = {}
    for t in sg: by.setdefault(t["date"], []).append(t)
    end = (today + timedelta(days=HORIZON)).isoformat()
    n = {"times": 0, "prices": 0, "links": 0, "matched": 0}
    pairs, used = [], {}
    for ev in data["events"]:
        d = ev.get("start") or ""
        if not d or d < today.isoformat() or d > end or ev.get("tmId") or ev.get("status") == "cancelled": continue
        cands = [t for t in by.get(d, []) if same_venue(ev.get("venue") or "", t["venue"], ev.get("city") or t["city"]) and title_ok(ev, t)]
        if len(cands) != 1: continue   # none, or unsure which one: skip
        pairs.append((ev, cands[0])); used[id(cands[0])] = used.get(id(cands[0]), 0) + 1
    for ev, t in pairs:
        if used[id(t)] > 1: continue   # two of our shows look like one SeatGeek listing (early + late sets): skip both
        n["matched"] += 1; ev["sgId"] = t["id"]
        if not ev.get("time") and t["time"] and clock(t["time"]):
            ev["time"] = clock(t["time"]); n["times"] += 1
        if ev.get("priceFrom") is None and not ev.get("priceNote") and isinstance(t["low"], (int, float)) and t["low"] > 0:
            ev.update(priceFrom=round(t["low"]), priceEst=False, priceAsOf=today.isoformat(), priceSrc="seatgeek"); n["prices"] += 1
            if ev.get("priceTo") is not None and ev["priceTo"] < ev["priceFrom"]: ev["priceTo"] = None
        if "google.com/search" in (ev.get("url") or "") and t["url"]:
            ev["url"] = t["url"]; n["links"] += 1
    return n


def main():
    if not KEY:
        print("SEATGEEK_CLIENT_ID not set: nothing to do."); return 0
    today = date.today()
    data = json.load(open(PATH))
    sg, pages = fetch_all(today)
    n = apply(data, sg, today)
    data["sgNote"] = f"SeatGeek: {len(sg)} listings ({pages} calls), {n['matched']} matched, {n['times']} times, {n['prices']} prices, {n['links']} links filled."
    print(data["sgNote"])
    with open(PATH, "w") as f: json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    return 0


if __name__ == "__main__":
    sys.exit(main())
