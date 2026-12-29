#!/usr/bin/env python3
"""Fill in Ticketmaster prices on events.json (runs in GitHub Actions, after the daily refresh).

Uses Ticketmaster's free Discovery API (official data, no scraping). Needs the repo secret TM_API_KEY.
It touches price fields, marks shows Ticketmaster lists as cancelled, and adds up to 60 missing shows a day at
venues we already list (see add_missing below). No UI changes.

Rules
- Match a show only when the date is the same AND the venue matches AND the title/artist matches.
  A wrong match is worse than an estimate, so anything unsure is skipped.
- priceFrom = Ticketmaster's lowest listed price (whole $). If the show already has a fresh price
  (checked in the last 3 days) from another site, keep whichever is lower: that's the cheapest way in.
- Price moves of $5+ are tracked the same way the daily refresh does (priceWas / priceChangedAt).
"""
import json, os, re, sys, time, unicodedata, urllib.parse, urllib.request
from datetime import date, datetime, timedelta, timezone
from difflib import SequenceMatcher

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from refresh_core import better_link, genres_for   # shared with scripts/ingest.py (one set of rules)

KEY = os.environ.get("TM_API_KEY", "").strip()
PATH = sys.argv[1] if len(sys.argv) > 1 else "events.json"
API = "https://app.ticketmaster.com/discovery/v2/events.json"
CENTER = "33.7455,-117.8677"  # Santa Ana
RADIUS = 125                  # miles, matches the app's ~120 mi scope
SEGMENTS = ["Music", "Arts & Theatre"]  # comedy lives under Arts & Theatre
WINDOW_DAYS = 7
HORIZON_DAYS = 280
FRESH_DAYS = 3

STOP = {"the", "a", "an", "at", "and", "&", "with", "w", "feat", "ft", "presents", "live", "tour", "in", "of",
        "concert", "show", "theatre", "theater", "night", "tickets", "ticket", "vip", "package", "packages", "la", "los", "angeles"}

def norm(s):
    s = unicodedata.normalize("NFKD", str(s or "")).encode("ascii", "ignore").decode().lower()
    s = re.sub(r"\(.*?\)|\[.*?\]", " ", s)
    return re.sub(r"[^a-z0-9 ]+", " ", s)

def toks(s):
    return {t for t in norm(s).split() if t not in STOP and len(t) > 1}

def sim(a, b):
    a, b = " ".join(sorted(toks(a))), " ".join(sorted(toks(b)))
    return SequenceMatcher(None, a, b).ratio() if a and b else 0.0

def venue_ok(ours, theirs):
    a, b = toks(ours), toks(theirs)
    if not a or not b:
        return False
    overlap = len(a & b) / min(len(a), len(b))
    return overlap >= 0.5 or sim(ours, theirs) >= 0.75

def title_ok(ev, tm):
    names = [tm["name"]] + tm["artists"]
    arts = ev.get("artists") or ""
    if isinstance(arts, list):   # a few listings keep artists as a list
        arts = ", ".join(str(a) for a in arts if a)
    ours = [ev.get("title") or ""] + [x for x in re.split(r",|·|/| w/ | with ", str(arts)) if x.strip()]
    best = 0.0
    for o in ours:
        for n in names:
            best = max(best, sim(o, n))
            to, tn = toks(o), toks(n)
            if to and tn and (to <= tn or tn <= to) and min(len(to), len(tn)) >= 1 and len(" ".join(to & tn)) >= 4:
                best = max(best, 0.9)
    return best >= 0.72

def clean_url(u):
    """Ticketmaster wraps links in affiliate tracking (impact/evyy.net) when the developer profile has an
    affiliate ID. We don't use the affiliate program, so unwrap to the plain ticket page."""
    if not u:
        return u
    p = urllib.parse.urlparse(u)
    if "evyy.net" in p.netloc or "impact" in p.netloc:
        inner = urllib.parse.parse_qs(p.query).get("u")
        if inner:
            u = inner[0]
    p = urllib.parse.urlparse(u)
    q = [(k, v) for k, v in urllib.parse.parse_qsl(p.query) if not k.startswith("utm_")]
    return urllib.parse.urlunparse(p._replace(query=urllib.parse.urlencode(q)))

def get(params, tries=4):
    url = API + "?" + urllib.parse.urlencode({**params, "apikey": KEY})
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "show-shack/1.0"}), timeout=30) as r:
                time.sleep(0.25)  # stay under 5 requests/second
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code == 429:
                time.sleep(2 + 2 * i); continue
            if e.code in (401, 403):
                sys.exit(f"Ticketmaster rejected the key (HTTP {e.code}). Check the TM_API_KEY secret.")
            time.sleep(1 + i)
        except Exception:
            time.sleep(1 + i)
    return None

def first_sale(sales):
    """The earliest moment anyone could buy (first presale or public on-sale), as YYYY-MM-DD.
    Ticketmaster has no "announced" date; the first sale window is the closest public signal (announcements
    usually land the same day or a few days before). Placeholder dates (1900, TBA) are ignored."""
    ds = [((sales.get("public") or {}).get("startDateTime") or "")]
    ds += [(p or {}).get("startDateTime") or "" for p in (sales.get("presales") or [])]
    ds = [d[:10] for d in ds if len(d) >= 10 and d[:4] >= "2015"]
    return min(ds) if ds else None


def fetch_all():
    out, today = [], date.today()
    for seg in SEGMENTS:
        d = today
        while d < today + timedelta(days=HORIZON_DAYS):
            e = d + timedelta(days=WINDOW_DAYS)
            page = 0
            while True:
                j = get({"latlong": CENTER, "radius": RADIUS, "unit": "miles", "countryCode": "US",
                         "segmentName": seg, "startDateTime": f"{d}T00:00:00Z", "endDateTime": f"{e}T00:00:00Z",
                         "size": 200, "page": page, "sort": "date,asc"})
                if not j:
                    break
                for x in (j.get("_embedded") or {}).get("events", []):
                    v = ((x.get("_embedded") or {}).get("venues") or [{}])[0]
                    pr = face_ranges(x.get("priceRanges"))
                    cl = (x.get("classifications") or [{}])[0]
                    out.append({
                        "id": x.get("id"), "name": x.get("name") or "", "url": clean_url(x.get("url")),
                        "date": ((x.get("dates") or {}).get("start") or {}).get("localDate"),
                        "time": ((x.get("dates") or {}).get("start") or {}).get("localTime"),
                        "seg": (cl.get("segment") or {}).get("name") or "", "genre": (cl.get("genre") or {}).get("name") or "",
                        "sub": (cl.get("subGenre") or {}).get("name") or "",
                        "max": max((p.get("max") or 0 for p in pr), default=None),
                        "status": (((x.get("dates") or {}).get("status") or {}).get("code") or "").lower(),
                        "onsale": ((x.get("sales") or {}).get("public") or {}).get("startDateTime"),
                        "sale0": first_sale(x.get("sales") or {}),
                        "presale": first_sale({"presales": (x.get("sales") or {}).get("presales")}),
                        "venue": v.get("name") or "", "city": (v.get("city") or {}).get("name") or "",
                        "artists": [a.get("name") for a in ((x.get("_embedded") or {}).get("attractions") or []) if a.get("name")],
                        "min": min((p["min"] for p in pr), default=None),
                    })
                pg = j.get("page") or {}
                page += 1
                if page >= (pg.get("totalPages") or 0) or (page + 1) * 200 > 1000:
                    break
            d = e
    return out

# ---- adding shows we're missing ----
# Only at venues we already list (so the name, city and map pin are ours), only on dates where we list NOTHING at that
# venue (so a show we have under a different title can't be added twice), one show per venue per night, music, comedy
# and theater only, no parking/VIP/package listings. Added shows carry "src": "tm-auto" and "tmId"; the daily refresh
# updates them instead of adding its own copy (scripts/refresh-extra.md).
ADD_MAX, ADD_PER_VENUE = 120, 20   # per run; it runs every morning, so the backlog fills in over a few days
# Comedy clubs run early + late sets. A night we already list can get a second comedy show from Ticketmaster only when
# its start is at least SET_GAP minutes from every show we list there that night, and all of those have a known time.
SET_GAP = 60
CLOCK_RE = re.compile(r"(\d{1,2})(?::(\d\d))?\s*([ap])\.?\s?m\b", re.I)
def face_ranges(ranges):
    """Ticketmaster price ranges we can show as the face price.

    $0 means "no price set", never "free". A range whose type says it includes fees ("standard including fees")
    is not the face price: when a show has both kinds we keep the face one, and when it only has fee-inclusive
    ranges we keep none, so the show reads "price TBA" instead of a number that's too high
    (Bug Guts at Belly Up: Ticketmaster $33, face $25)."""
    usable = [p for p in (ranges or []) if (p.get("min") or 0) > 0 and (p.get("currency") or "USD") == "USD"]
    return [p for p in usable if "fee" not in (p.get("type") or "").lower()]


def minutes(s):
    """'9:30 PM' -> 1290. With 'Doors 7 PM · show 8 PM' the last time (the show) wins. None when there's no clock time."""
    ms = CLOCK_RE.findall(str(s or ""))
    if not ms:
        return None
    h, m, ap = ms[-1]
    return (int(h) % 12 + (12 if ap.lower() == "p" else 0)) * 60 + int(m or 0)

DOORS_RE = re.compile(r"doors?\s*(?:open\s*)?(?:at\s*)?\d{1,2}(?::\d\d)?\s*[ap]\.?\s?m\b", re.I)
def set_minutes(s):
    """Every show start in a time: '7:00 PM & 9:30 PM' -> [1140, 1290]; doors times don't count. [] when none.
    (minutes() alone keeps only the last one, which let the TM job add a '7 PM' set we already list as '7 & 9'.)"""
    ms = CLOCK_RE.findall(DOORS_RE.sub("", str(s or "")))
    return [(int(h) % 12 + (12 if ap.lower() == "p" else 0)) * 60 + int(m or 0) for h, m, ap in ms] or \
        ([minutes(s)] if minutes(s) is not None else [])
JUNK = re.compile(r"\b(parking|vip|packages?|upgrades?|add[- ]?ons?|gift ?cards?|vouchers?|tailgate|suites?|premium seat|"
                  r"club access|lounge access|camping|shuttle|lockers?|season pass|meet ?(and|&) ?greets?|soundcheck|merch|"
                  r"fast ?lane|early entry|cabanas?)\b", re.I)
# Genres come from refresh_core.genres_for (whole-word matches on Ticketmaster's genre + sub-genre labels).
# Dec 2026: country no longer lands in "indie", R&B goes to "hiphop" (the app's chip says "Hip-hop / R&B").
def tm_genres(t):
    return genres_for(t.get("genre"), t.get("sub"))

# Stricter than venue_ok (which is fine for pricing, where the date and title must match too): the city's words and
# generic words don't count, so "Ventura Music Hall" is not "Ventura Promenade" and "Gaslamp Long Beach" is not
# "Cal State Long Beach". What's left of one name must be contained in the other.
GENERIC = {"theatre", "theater", "hall", "music", "club", "center", "centre", "lounge", "room", "bar", "house", "arena",
           "amphitheatre", "amphitheater", "ballroom", "stage", "venue", "district", "village", "downtown", "beach",
           "beaches", "park", "plaza", "promenade", "arts", "art", "artists", "concert", "concerts", "events", "sd", "ca"}

def same_venue(ours, theirs, city):
    if sim(ours, theirs) >= 0.9:
        return True
    c = toks(city)
    a, b = toks(ours) - c - GENERIC, toks(theirs) - c - GENERIC
    return bool(a and b and (a <= b or b <= a))

def kind_of(t):
    g = (t["genre"] or "").lower()
    if g == "comedy" or (t["sub"] or "").lower() == "comedy":
        return "comedy"
    if t["seg"] == "Music":
        return "concert"
    if t["seg"] == "Arts & Theatre" and g in ("theatre", "musical", "performance art", "variety", "magic & illusion", "dance"):
        return "theater"
    return None

def clock(s):
    try:
        h, m = int(s[:2]), int(s[3:5])
    except Exception:
        return None
    return f"{(h % 12) or 12}:{m:02d} {'AM' if h < 12 else 'PM'}"

def slug(s, n=40):
    s = unicodedata.normalize("NFKD", str(s or "")).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")[:n].strip("-")

def add_missing(data, tm, today):
    evs = data.get("events", [])
    today_s, last = today.isoformat(), (today + timedelta(days=HORIZON_DAYS)).isoformat()
    venues = {}   # our venues with a map pin: (venue, city) -> {lat, lon, n}
    for e in evs:
        if e.get("venue") and e.get("city") and isinstance(e.get("lat"), (int, float)) and "see tickets" not in e["venue"]:
            v = venues.setdefault((e["venue"], e["city"]), {"lat": e["lat"], "lon": e["lon"], "n": 0})
            v["n"] += 1
    taken, ids, tm_ids = set(), {e.get("id") for e in evs}, {e.get("tmId") for e in evs if e.get("tmId")}
    for e in evs:   # every night each of our venues already has something (incl. multi-night runs)
        if e.get("start") and not e.get("recurrence"):
            try:
                d0 = date.fromisoformat(e["start"]); end = date.fromisoformat(e.get("end") or e["start"])
            except ValueError:
                continue
            d = d0
            while d <= end and (d - d0).days < 60:
                taken.add((norm(e.get("venue")), d.isoformat())); d += timedelta(days=1)
    by_date = {}
    for e in evs:
        if e.get("start"):
            by_date.setdefault(e["start"], []).append(e)
    added, per_venue = 0, {}
    for t in sorted(tm, key=lambda x: x["date"] or ""):
        if added >= ADD_MAX:
            break
        d = t["date"]
        if not d or d < today_s or d > last or t["id"] in tm_ids or t["status"] != "onsale" or JUNK.search(t["name"]):
            continue
        k = kind_of(t)
        if not k:
            continue
        mine = [(vk, v) for vk, v in venues.items() if norm(vk[1]) == norm(t["city"]) and same_venue(vk[0], t["venue"], vk[1])]
        if not mine:
            continue
        (vname, vcity), v = max(mine, key=lambda x: x[1]["n"])
        if per_venue.get(vname, 0) >= ADD_PER_VENUE:
            continue
        second = False
        if (norm(vname), d) in taken:   # we list something there that night: only a separate comedy set gets in
            night = [o for o in by_date.get(d, []) if norm(o.get("venue")) == norm(vname)]
            tmin = minutes(clock(t.get("time") or ""))
            ours = [set_minutes(o.get("time")) for o in night]
            if k != "comedy" or tmin is None or not night or [] in ours or any(abs(m - tmin) < SET_GAP for ms in ours for m in ms):
                continue
            second = True
        # same show listed under another venue name (a second set's own early show at this venue doesn't count)
        if any(title_ok(o, t) for o in by_date.get(d, []) if not (second and norm(o.get("venue")) == norm(vname))):
            continue
        title = t["name"].strip()
        artists = ", ".join(a for a in t["artists"] if norm(a) != norm(title)) or None
        genres = tm_genres(t) if k == "concert" else []
        eid, i = f"{slug(title)}-{slug(vname, 20)}-{d}", 2
        while eid in ids:
            eid, i = f"{slug(title)}-{slug(vname, 20)}-{d}-{i}", i + 1
        onsale = (t.get("onsale") or "")[:10]
        lo = int(round(t["min"])) if t["min"] else None
        hi = int(round(t["max"])) if t.get("max") and lo is not None and t["max"] > t["min"] else None
        evs.append({"id": eid, "title": title, "artists": artists, "kind": k, "genres": genres, "venue": vname, "city": vcity,
                    "lat": v["lat"], "lon": v["lon"], "start": d, "end": None, "time": clock(t.get("time") or ""),
                    "priceFrom": lo, "priceTo": hi, "priceEst": False, "priceAvg": None, "priceNote": None,
                    "priceAsOf": today_s if lo is not None else None, "priceSrc": "ticketmaster" if lo is not None else None,
                    "priceWas": None, "priceChangedAt": None, "onSaleAt": onsale if onsale > today_s else None, "ages": None,
                    "note": None, "url": t["url"], "status": "announced" if onsale > today_s else "on sale",
                    "updatedAt": today_s, "src": "tm-auto", "tmId": t["id"], "tmVenue": t["venue"],
                    "announcedAt": t.get("sale0")})
        ids.add(eid); tm_ids.add(t["id"]); taken.add((norm(vname), d)); by_date.setdefault(d, []).append(evs[-1])
        per_venue[vname] = per_venue.get(vname, 0) + 1; added += 1
    return added

def run(data, tm=None):
    """The whole Ticketmaster pass on loaded data (scripts/ingest.py calls this too). Returns the summary line."""
    if tm is None:
        tm = fetch_all()
    by_date = {}
    for t in tm:
        if t["date"]:
            by_date.setdefault(t["date"], []).append(t)
    today = datetime.now(timezone.utc).astimezone().date()
    today_s = today.isoformat()
    fresh_cut = (today - timedelta(days=FRESH_DAYS)).isoformat()
    matched = priced = changed = cancelled = dated = timed = genred = 0
    for ev in data.get("events", []):
        if ev.get("url"):
            ev["url"] = clean_url(ev["url"])
        if ev.get("priceSrc") == "ticketmaster" and ev.get("priceFrom") == 0:
            ev["priceFrom"], ev["priceSrc"] = None, None
    for ev in data.get("events", []):
        if ev.get("recurrence") or not ev.get("start") or (ev.get("end") or ev["start"]) < today_s:
            continue
        cands = [t for t in by_date.get(ev["start"], []) if venue_ok(ev.get("venue"), t["venue"]) and title_ok(ev, t)]
        if not cands:
            continue
        matched += 1
        # Ticketmaster still lists it on this date at this venue today: that's a ticket-seller page seeing the show, which
        # is what "checked" means (scripts/refresh-extra.md, scripts/accuracy.py). Same rule the refresh follows.
        ev["updatedAt"] = today_s
        # missing show time: fill it from Ticketmaster's official start time, only when every match agrees on one time
        # (early + late sets with different times are skipped) and it isn't a midnight placeholder. Never overwrites a time.
        if not str(ev.get("time") or "").strip():
            ts = {str(t.get("time"))[:5] for t in cands if t.get("time")}
            if len(ts) == 1 and next(iter(ts)) != "00:00":
                c = clock(next(iter(ts)))
                if c:
                    ev["time"], ev["timeSrc"] = c, "ticketmaster"; timed += 1
        # missing genres on a music show: fill them from Ticketmaster's own genre label (same map as added shows).
        # Never replaces genres we already have. Powers the genre chips and "Because you're into...".
        # Shows we added from Ticketmaster (src tm-auto) were tagged with the old map, so they get Ticketmaster's labels again.
        if ev.get("kind") in ("concert", "club", "festival") and (not ev.get("genres") or ev.get("src") == "tm-auto"):
            gs = sorted({g for t in cands for g in tm_genres(t)})
            if gs and gs != sorted(ev.get("genres") or []):
                ev["genres"] = gs; genred += 1
        sale0 = min((t["sale0"] for t in cands if t.get("sale0")), default=None)
        if sale0 and (not ev.get("announcedAt") or sale0 < ev["announcedAt"]):
            ev["announcedAt"] = sale0   # powers "Just announced" (scripts/firstseen.py)
        # on-sale + presale dates (the Tickets hub, "On sale Sat" pills and the 9 AM on-sale push read these)
        pub = min(((t.get("onsale") or "")[:10] for t in cands if (t.get("onsale") or "")[:4] >= "2015"), default=None)
        pre = min((t["presale"] for t in cands if t.get("presale")), default=None)
        if ev.get("status") not in ("sold out", "cancelled"):
            if pub and pub > today_s:
                if ev.get("status") != "announced" or ev.get("onSaleAt") != pub:
                    dated += 1
                ev["status"], ev["onSaleAt"] = "announced", pub
            if pre and pre >= today_s and (not pub or pre < pub):
                ev["presaleAt"] = pre
            elif ev.get("presaleAt") and ev["presaleAt"] < today_s:
                ev.pop("presaleAt")
        if any(t["status"] == "cancelled" for t in cands) and all(t["status"] == "cancelled" for t in cands):
            if ev.get("status") != "cancelled":
                ev["status"] = "cancelled"; cancelled += 1
            continue
        live = [t for t in cands if t["status"] not in ("cancelled", "offsale")]
        mins = [t["min"] for t in live if t["min"] is not None]
        if not mins:
            continue
        tm_min = int(round(min(mins)))
        old = ev.get("priceFrom")
        fresh_other = old is not None and (ev.get("priceAsOf") or "") >= fresh_cut and ev.get("priceSrc") != "ticketmaster"
        new = min(old, tm_min) if fresh_other else tm_min
        if new == old and fresh_other:
            continue  # the other site's price is already the cheapest and fresh
        same_src = ev.get("priceSrc") == "ticketmaster" and new == tm_min
        if old is not None and abs(new - old) >= 5 and same_src:   # a real move, not just a different site's price
            ev["priceWas"], ev["priceChangedAt"] = old, today_s; changed += 1
        if ev.get("status") == "announced" and any(t["status"] == "onsale" for t in live):
            ev["status"], ev["onSaleAt"] = "on sale", (pub if pub and pub <= today_s else today_s)
        ev["priceFrom"], ev["priceEst"], ev["priceAsOf"] = new, False, today_s
        if new == tm_min:
            ev["priceSrc"] = "ticketmaster"
            if not ev.get("priceTo") or ev.get("priceTo") < new:
                ev["priceTo"] = None
        if live[0].get("url") and better_link(ev.get("url"), live[0]["url"]):
            ev["url"] = live[0]["url"]  # Ticketmaster's event page beats a search link, a venue page or a resale page
        priced += 1
    # an "announced" show whose on-sale day has passed is on sale now (or sold out, which the refresh marks when listed)
    for ev in data.get("events", []):
        if ev.get("status") == "announced" and ev.get("onSaleAt") and ev["onSaleAt"] <= today_s:
            ev["status"] = "on sale"; dated += 1
        if ev.get("presaleAt") and ev["presaleAt"] < today_s:
            ev.pop("presaleAt")
    added = add_missing(data, tm, today)
    note = (f"Ticketmaster: {len(tm)} listings checked, {matched} matched, {priced} priced, {changed} price moves, "
            f"{cancelled} cancelled, {dated} on-sale dates fixed, {timed} missing times filled, {genred} genres filled, {added} added.")
    data["tmNote"], data["tmRun"] = note, datetime.now(timezone.utc).isoformat(timespec="seconds")
    return note


def main():
    if not KEY:
        print("No TM_API_KEY secret yet; skipping Ticketmaster prices.")
        return 0
    data = json.load(open(PATH, encoding="utf-8"))
    n_start = len(data.get("events", []))
    note = run(data)
    n_before = len(data.get("events", []))
    s = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    assert len(json.loads(s)["events"]) == n_before and n_before >= n_start
    open(PATH, "w", encoding="utf-8").write(s)
    print(note)
    return 0

if __name__ == "__main__":
    sys.exit(main())
