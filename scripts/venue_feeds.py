#!/usr/bin/env python3
"""Read venues' own calendars on a schedule (runs in GitHub Actions, no Claude, no WebFetch, no permission prompts).

Why: the daily refresh reads ~20 venue pages a day by hand and never reaches the rest, so most shows in the next two
weeks go "unchecked" (docs/sites-and-accuracy.md, Plan A step 3). Many venue sites publish their calendar in a form a
script can read. This job reads those, for the venues listed in feeds.json.

What it reads on each page in feeds.json (first one that gives upcoming shows wins):
  1. schema.org Event data (<script type="application/ld+json">), which most ticketing plugins and many venue
     sites put on their calendar page so search engines can show the dates.
  2. The Events Calendar's public REST API (WordPress sites: /wp-json/tribe/events/v1/events).
  3. An iCal feed (.ics / webcal / ?ical=1), given directly or linked from the page.
It honours robots.txt and identifies itself. A page it can't read is reported and skipped, never guessed.

What it changes in events.json (only for the venues in feeds.json):
  * A show the venue's page lists on the same date with a matching title (tm_prices.py matching rules):
      - updatedAt = today: we saw it on the official page today (the 14-day accuracy target, scripts/accuracy.py)
      - missing time -> the venue's time
      - missing or resale price -> the venue's face price, priceSrc = the venue's site
      - Google-search or resale link -> the venue's own event page
      - the venue marks it cancelled / sold out -> status follows
  * A show the venue lists on a date where we list nothing at that venue: added (capped per run), with the venue's
    name, city and map pin copied from shows we already list there. Price null unless the venue shows one.
  * Shows we list that the venue no longer shows: counted in the note only. The daily refresh's "Shows that vanished"
    rule decides, because a calendar page can be cut short.
Never changes a date, title or venue, never invents a time, price or pin, never removes a show.

Usage: python3 scripts/venue_feeds.py [events.json] [--dry-run] [--only "Venue name"]
  --dry-run: read every feed and print what it found and what it would change; writes nothing.
  --only: just that feed (for checking a new entry in feeds.json).
Writes feeds-status.json (one line per feed: read ok, how, shows found) so dead feeds are easy to spot.
"""
import html, json, os, re, sys, time, urllib.error, urllib.parse, urllib.request, urllib.robotparser
from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from tm_prices import norm, toks, title_ok, same_venue, venue_ok, slug, JUNK, set_minutes   # same matching rules

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
ARGS = [a for a in sys.argv[1:] if not a.startswith("--")]
DRY = "--dry-run" in sys.argv
ONLY = sys.argv[sys.argv.index("--only") + 1] if "--only" in sys.argv else None
if ONLY:
    ARGS = [a for a in ARGS if a != ONLY]
PATH = ARGS[0] if ARGS else os.path.join(ROOT, "events.json")
FEEDS = os.path.join(ROOT, "feeds.json")
STATUS = os.path.join(ROOT, "feeds-status.json")

LA = ZoneInfo("America/Los_Angeles")
UA = "ShowShackBot/1.0 (+https://theshowshack.com; reads public venue calendars once or twice a day)"
TIMEOUT, MAX_BYTES, PAUSE = 25, 4_000_000, 1.0
HORIZON_DAYS = 200
ADD_MAX, ADD_PER_VENUE = 80, 15
RESALE = ("gametime", "vividseats", "stubhub", "seatgeek", "tickpick", "ticketsmarter")
WEAK_LINK = ("google.com/search",) + RESALE + ("songkick.com", "americanarenas", "discotech")
EVENT_TYPES = {"event", "musicevent", "comedyevent", "theaterevent", "danceevent", "socialevent", "festival",
               "screeningevent", "literaryevent", "educationevent", "exhibitionevent", "sportsevent", "visualartsevent"}

_robots = {}


def allowed(url):
    p = urllib.parse.urlparse(url)
    base = f"{p.scheme}://{p.netloc}"
    if base not in _robots:
        rp = urllib.robotparser.RobotFileParser()
        try:
            req = urllib.request.Request(base + "/robots.txt", headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
                rp.parse(r.read(200_000).decode("utf-8", "replace").splitlines())
        except urllib.error.HTTPError as e:
            rp.parse([] if e.code in (404, 410) else ["User-agent: *", "Disallow: /"])   # 401/403/5xx: stay out
        except Exception:
            rp.parse([])   # no robots.txt reachable: the page fetch itself will tell
        _robots[base] = rp
    return _robots[base].can_fetch(UA, url)


def fetch(url):
    """(status, text, final_url). status is 'ok', 'robots', or an error string."""
    if not allowed(url):
        return "robots", "", url
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "text/html,application/json,text/calendar,*/*"})
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
            body = r.read(MAX_BYTES)
            cs = r.headers.get_content_charset() or "utf-8"
            time.sleep(PAUSE)
            return "ok", body.decode(cs, "replace"), r.geturl()
    except urllib.error.HTTPError as e:
        return f"HTTP {e.code}", "", url
    except Exception as e:
        return f"{type(e).__name__}", "", url


# ---------- reading a page ----------

def clock12(h, m):
    return f"{(h % 12) or 12}:{m:02d} {'AM' if h < 12 else 'PM'}"


def when(s):
    """ISO date/datetime -> (YYYY-MM-DD, '8:00 PM' or None) in LA time. A bare date, or midnight on the dot, has no time."""
    s = str(s or "").strip()
    m = re.match(r"(\d{4})-(\d\d)-(\d\d)(?:[T ](\d\d):(\d\d)(?::\d\d(?:\.\d+)?)?\s*(Z|[+-]\d\d:?\d\d)?)?", s)
    if not m:
        return None, None
    y, mo, d, hh, mm, tz = m.groups()
    if hh is None:
        return f"{y}-{mo}-{d}", None
    dt = datetime(int(y), int(mo), int(d), int(hh), int(mm))
    if tz:
        off = timezone.utc if tz == "Z" else timezone(timedelta(hours=int(tz[:3]), minutes=int(tz[0] + tz[-2:])))
        dt = dt.replace(tzinfo=off).astimezone(LA)
    t = None if (dt.hour, dt.minute) == (0, 0) else clock12(dt.hour, dt.minute)
    return dt.date().isoformat(), t


def num(x):
    try:
        v = float(str(x).replace("$", "").replace(",", "").strip())
        return v if v > 0 else None
    except (TypeError, ValueError):
        return None


def walk(o):
    if isinstance(o, dict):
        yield o
        for v in o.values():
            yield from walk(v)
    elif isinstance(o, list):
        for v in o:
            yield from walk(v)


def types(o):
    t = o.get("@type")
    return {str(x).lower() for x in (t if isinstance(t, list) else [t]) if x}


def from_jsonld(text, base):
    out = []
    for raw in re.findall(r"<script[^>]+application/ld\+json[^>]*>(.*?)</script>", text, re.S | re.I):
        raw = raw.strip().strip("<!--").strip("-->").strip()
        try:
            data = json.loads(raw)
        except ValueError:
            try:
                data = json.loads(html.unescape(raw))
            except ValueError:
                continue
        for o in walk(data):
            if not (types(o) & EVENT_TYPES) or not o.get("startDate") or not o.get("name"):
                continue
            d, t = when(o.get("startDate"))
            if not d:
                continue
            offers = o.get("offers") or []
            offers = offers if isinstance(offers, list) else [offers]
            prices, sold, cur_ok = [], False, True
            for of in offers:
                if not isinstance(of, dict):
                    continue
                if of.get("priceCurrency") and str(of["priceCurrency"]).upper() != "USD":
                    cur_ok = False
                for k in ("price", "lowPrice", "highPrice"):
                    v = num(of.get(k))
                    if v:
                        prices.append(v)
                if "soldout" in str(of.get("availability") or "").lower().replace(" ", ""):
                    sold = True
            loc = o.get("location") or {}
            loc = loc[0] if isinstance(loc, list) and loc else loc
            geo = (loc.get("geo") or {}) if isinstance(loc, dict) else {}
            st = str(o.get("eventStatus") or "").lower()
            out.append({
                "title": html.unescape(str(o["name"])).strip(), "date": d, "time": t,
                "url": urllib.parse.urljoin(base, str(o.get("url") or "")) if o.get("url") else None,
                "lo": min(prices) if prices and cur_ok else None, "hi": max(prices) if prices and cur_ok else None,
                "status": "cancelled" if "cancel" in st else ("postponed" if "postpon" in st or "reschedul" in st
                                                              else ("sold out" if sold else None)),
                "where": html.unescape(str(loc.get("name") or "")) if isinstance(loc, dict) else "",
                "lat": num(geo.get("latitude")), "lon": num(geo.get("longitude")),
                "performers": [p.get("name") for p in walk(o.get("performer") or []) if isinstance(p, dict) and p.get("name")],
            })
    return out


def from_tribe(origin, today):
    out, page = [], 1
    while page <= 4:
        url = f"{origin}/wp-json/tribe/events/v1/events?per_page=50&page={page}&start_date={today}"
        st, text, _ = fetch(url)
        if st != "ok":
            break
        try:
            j = json.loads(text)
        except ValueError:
            break
        for e in j.get("events") or []:
            d, t = when(e.get("start_date"))
            if e.get("all_day"):
                t = None
            vals = [num(v) for v in ((e.get("cost_details") or {}).get("values") or [])]
            vals = [v for v in vals if v]
            v = e.get("venue") or {}
            out.append({"title": html.unescape(re.sub("<[^>]+>", "", e.get("title") or "")).strip(), "date": d, "time": t,
                        "url": e.get("url"), "lo": min(vals) if vals else None, "hi": max(vals) if vals else None,
                        "status": None, "where": html.unescape(v.get("venue") or "") if isinstance(v, dict) else "",
                        "lat": None, "lon": None, "performers": []})
        if not j.get("next_rest_url"):
            break
        page += 1
    return out


def unfold(text):
    return re.sub(r"\r?\n[ \t]", "", text)


def from_ics(text):
    out = []
    for block in re.findall(r"BEGIN:VEVENT(.*?)END:VEVENT", unfold(text), re.S):
        f = {}
        for line in block.strip().splitlines():
            if ":" not in line:
                continue
            k, v = line.split(":", 1)
            name, params = k.split(";")[0].upper(), k.upper()
            f[name] = (v.strip(), params)
        if "DTSTART" not in f or "SUMMARY" not in f:
            continue
        v, params = f["DTSTART"]
        m = re.match(r"(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)\d*(Z?))?", v)
        if not m:
            continue
        y, mo, d, hh, mm, z = m.groups()
        if hh is None or "VALUE=DATE" in params:
            ds, t = f"{y}-{mo}-{d}", None
        else:
            dt = datetime(int(y), int(mo), int(d), int(hh), int(mm))
            tzm = re.search(r"TZID=([^;:]+)", params)
            if z:
                dt = dt.replace(tzinfo=timezone.utc).astimezone(LA)
            elif tzm:
                try:
                    dt = dt.replace(tzinfo=ZoneInfo(tzm.group(1).strip('"'))).astimezone(LA)
                except Exception:
                    pass
            ds, t = dt.date().isoformat(), (None if (dt.hour, dt.minute) == (0, 0) else clock12(dt.hour, dt.minute))
        st = (f.get("STATUS") or ("", ""))[0].lower()
        summ = f["SUMMARY"][0].replace("\\,", ",").replace("\\;", ";").replace("\\n", " ")
        out.append({"title": summ.strip(), "date": ds, "time": t, "url": (f.get("URL") or (None,))[0], "lo": None, "hi": None,
                    "status": "cancelled" if st == "cancelled" else None,
                    "where": (f.get("LOCATION") or ("", ""))[0].replace("\\,", ","), "lat": None, "lon": None, "performers": []})
    return out


def read_feed(url, today):
    """(how, events, error). Tries each kind of feed on one URL."""
    st, text, final = fetch(url)
    if st != "ok":
        return None, [], st
    if text.lstrip().startswith("BEGIN:VCALENDAR"):
        return "ical", from_ics(text), None
    evs = from_jsonld(text, final)
    if [e for e in evs if e["date"] >= today]:
        return "schema.org", evs, None
    p = urllib.parse.urlparse(final)
    origin = f"{p.scheme}://{p.netloc}"
    if "tribe-events" in text or "/wp-json/" in text:
        evs = from_tribe(origin, today)
        if evs:
            return "events-calendar api", evs, None
    m = re.search(r"""href=["']((?:webcal|https?)://[^"']+?(?:\.ics|ical=1)[^"']*|/[^"']+?(?:\.ics|ical=1)[^"']*)["']""", text, re.I)
    if m:
        ics = urllib.parse.urljoin(final, html.unescape(m.group(1)).replace("webcal://", "https://"))
        st2, t2, _ = fetch(ics)
        if st2 == "ok" and t2.lstrip().startswith("BEGIN:VCALENDAR"):
            return "ical (linked)", from_ics(t2), None
    return None, [], "no calendar data on page" + page_hint(text, final)


# Ticketing / site platforms whose marks on a page say where the calendar really comes from. Only used to explain a
# page that couldn't be read, so feeds.json can be pointed at the right URL; nothing is read from these.
PLATFORMS = ("etix", "ticketweb", "seetickets", "axs.com", "dice.fm", "tixr", "eventbrite", "ticketmaster", "prekindle",
             "showclix", "venuepilot", "rockhouse", "squarespace", "wix.com", "webflow", "shopify", "__next_data__",
             "elfsight", "songkick", "bandsintown", "ld+json", "tribe-events", "wp-content")


def page_hint(text, final):
    low = text.lower()
    seen = [k for k in PLATFORMS if k in low]
    return f" ({len(text) // 1000} KB at {final}; marks: {', '.join(seen) or 'none'})"


# ---------- matching and changes ----------

def at_venue(fe, names, city):
    """Is this listing at one of our venue names? No location on the listing = the page's own venue."""
    w = fe.get("where") or ""
    if not w or not toks(w):
        return names[0]
    for n in names:
        if same_venue(n, w, city) or venue_ok(n, w):
            return n
    return None


def host(u):
    return re.sub(r"^www\.", "", urllib.parse.urlparse(u or "").netloc.lower())


def weak(u):
    u = (u or "").lower()
    return not u or any(w in u for w in WEAK_LINK)


def as_tm(fe):
    return {"name": fe["title"], "artists": [p for p in fe.get("performers") or [] if p]}


def main():
    today = datetime.now(LA).date()
    t0, last = today.isoformat(), (today + timedelta(days=HORIZON_DAYS)).isoformat()
    cfg = json.load(open(FEEDS, encoding="utf-8"))
    data = json.load(open(PATH, encoding="utf-8"))
    evs = data.get("events", [])
    n_start = len(evs)
    by_venue = {}
    for e in evs:
        by_venue.setdefault(e.get("venue"), []).append(e)
    ids = {e.get("id") for e in evs}
    status, totals = [], {"read": 0, "dead": 0, "seen": 0, "timed": 0, "priced": 0, "linked": 0, "status": 0, "matched": 0, "added": 0, "gone": 0}
    added_all = 0

    for feed in cfg.get("feeds", []):
        names = feed.get("venues") or [feed["venue"]]
        if ONLY and ONLY not in names:
            continue
        ours = [e for n in names for e in by_venue.get(n, [])]
        pinned = [e for e in ours if isinstance(e.get("lat"), (int, float)) and e.get("city")]
        city = feed.get("city") or (pinned[0]["city"] if pinned else "")
        how, got, err, used = None, [], None, None
        for url in feed.get("urls") or [feed.get("url")]:
            how, got, err = read_feed(url, t0)
            got = [g for g in got if g.get("date") and t0 <= g["date"] <= last and g.get("title")]
            if got:
                used = url
                break
        row = {"venue": " / ".join(names), "ok": bool(got), "how": how or err, "url": used, "found": len(got), "checked": t0}
        if not got:
            totals["dead"] += 1
            status.append(row)
            print(f"  ✗ {row['venue']}: {err or 'no upcoming shows'}")
            continue
        totals["read"] += 1
        c = {k: 0 for k in ("matched", "seen", "timed", "priced", "linked", "status", "added", "gone", "elsewhere")}
        listed = set()
        for fe in got:
            vn = at_venue(fe, names, city)
            if not vn:
                c["elsewhere"] += 1   # the venue presents a show at another room (Casbah at Quartyard etc.)
                continue
            same_day = [e for e in by_venue.get(vn, []) if e.get("start") == fe["date"] and not e.get("recurrence")]
            hits = [e for e in same_day if title_ok(e, as_tm(fe))]
            if len(hits) > 1 and fe.get("time"):   # early + late sets: the one with the same time
                ft = set_minutes(fe["time"])
                hits = [e for e in hits if set(set_minutes(e.get("time"))) & set(ft)] or hits
            for e in hits:
                listed.add(e.get("id"))
                c["matched"] += 1
                if e.get("updatedAt") != t0:
                    e["updatedAt"] = t0
                    c["seen"] += 1
                e["feedSeen"] = t0
                if not str(e.get("time") or "").strip() and fe.get("time") and len(hits) == 1:
                    e["time"], e["timeSrc"] = fe["time"], host(used); c["timed"] += 1
                src = str(e.get("priceSrc") or "").lower()
                if fe.get("lo") and e.get("status") != "sold out" and (e.get("priceFrom") is None or e.get("priceEst")
                                                                     or any(r in src for r in RESALE)):
                    e["priceFrom"] = int(round(fe["lo"]))
                    e["priceTo"] = int(round(fe["hi"])) if fe.get("hi") and fe["hi"] > fe["lo"] else None
                    e["priceEst"], e["priceAsOf"], e["priceSrc"] = False, t0, host(fe.get("url") or used)
                    c["priced"] += 1
                if fe.get("url") and not weak(fe["url"]) and weak(e.get("url")):
                    e["url"] = fe["url"]; c["linked"] += 1
                if fe.get("status") in ("cancelled", "sold out") and e.get("status") not in ("cancelled", fe["status"]):
                    e["status"] = fe["status"]; c["status"] += 1
        # shows to add: dates where we list nothing at that venue
        for fe in got:
            if added_all >= ADD_MAX or c["added"] >= ADD_PER_VENUE:
                break
            vn = at_venue(fe, names, city)
            if not vn or JUNK.search(fe["title"]) or fe.get("status") == "cancelled":
                continue
            pin = next((e for e in by_venue.get(vn, []) if isinstance(e.get("lat"), (int, float)) and e.get("city")), None)
            if not pin:
                continue
            if any(e.get("start") == fe["date"] or (e.get("start") or "") <= fe["date"] <= (e.get("end") or "")
                   for e in by_venue.get(vn, []) if not e.get("recurrence")):
                continue
            if any(e.get("start") == fe["date"] and title_ok(e, as_tm(fe)) for e in evs):   # same show under another venue name
                continue
            eid, i = f"{slug(fe['title'])}-{slug(vn, 20)}-{fe['date']}", 2
            while eid in ids:
                eid, i = f"{slug(fe['title'])}-{slug(vn, 20)}-{fe['date']}-{i}", i + 1
            lo = int(round(fe["lo"])) if fe.get("lo") else None
            new = {"id": eid, "title": fe["title"], "artists": ", ".join(p for p in fe.get("performers") or []
                                                                           if norm(p) != norm(fe["title"])) or None,
                   "kind": feed.get("kind") or pin.get("kind"), "genres": [], "venue": vn, "city": pin["city"],
                   "lat": pin["lat"], "lon": pin["lon"], "start": fe["date"], "end": None, "time": fe.get("time"),
                   "priceFrom": lo, "priceTo": int(round(fe["hi"])) if lo and fe.get("hi") and fe["hi"] > fe["lo"] else None,
                   "priceEst": False, "priceAvg": None, "priceNote": None, "priceAsOf": t0 if lo else None,
                   "priceSrc": host(fe.get("url") or used) if lo else None, "priceWas": None, "priceChangedAt": None,
                   "onSaleAt": None, "ages": None, "note": None, "url": fe.get("url") or used,
                   "status": "sold out" if fe.get("status") == "sold out" else "on sale",
                   "updatedAt": t0, "feedSeen": t0, "src": "venue-feed"}
            c["added"] += 1; added_all += 1
            if DRY:
                print(f"      + would add {fe['date']} {fe.get('time') or 'time TBA'}  {fe['title']}")
            evs.append(new); ids.add(eid); by_venue.setdefault(vn, []).append(new)
        # ours that the page doesn't show, inside the dates the page covers (note only)
        span = max(g["date"] for g in got)
        c["gone"] = sum(1 for n in names for e in by_venue.get(n, [])
                        if t0 <= (e.get("start") or "") <= span and not e.get("recurrence") and e.get("id") not in listed
                        and e.get("src") != "venue-feed" and e.get("status") != "cancelled")
        row.update({k: v for k, v in c.items() if v})
        status.append(row)
        for k in totals:
            totals[k] += c.get(k, 0)
        print(f"  ✓ {row['venue']}: {how}, {len(got)} upcoming · {c['matched']} matched ({c['seen']} newly checked), +{c['added']} new, "
              f"{c['priced']} prices, {c['timed']} times, {c['linked']} links, {c['gone']} not on their page"
              + (f", {c['elsewhere']} at other rooms" if c["elsewhere"] else ""))

    note = (f"Venue feeds: {totals['read']} read, {totals['dead']} unreadable · {totals['matched']} shows confirmed ({totals['seen']} newly checked), "
            f"{totals['added']} added, {totals['priced']} face prices, {totals['timed']} times, {totals['linked']} links, "
            f"{totals['status']} status changes, {totals['gone']} not on the venue's page")
    print(note)
    if DRY:
        print("Dry run: nothing written.")
        return 0
    data["feedNote"], data["feedRun"] = note, datetime.now(timezone.utc).isoformat(timespec="seconds")
    s = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    assert len(json.loads(s)["events"]) >= n_start   # never drops a show
    open(PATH, "w", encoding="utf-8").write(s)
    if not ONLY:
        json.dump({"about": "Written by scripts/venue_feeds.py every run: which venue calendars could be read. "
                            "ok=false means fix or replace that feed's urls in feeds.json.",
                   "run": t0, "feeds": status}, open(STATUS, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    return 0


if __name__ == "__main__":
    sys.exit(main())
