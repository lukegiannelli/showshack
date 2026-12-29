#!/usr/bin/env python3
"""Daily clean-up of events.json, run by the Ticketmaster job (tm-prices.yml) after every refresh.
Fixes the mistakes the refresh rules forbid but that still slip through, so they don't sit on the site:
  1. Duplicates: the same show listed twice at one venue on one day (same title), where one copy has no time or the
     two times only differ by "Doors". Keeps one copy (the one with a real time, then the shorter id), fills its empty
     fields from the other. Early + late sets (two different times) are two shows and stay.
  2. Banned sources (the refresh's URL RULE): a ticket link on a banned site becomes the Google-search fallback;
     a price taken from a banned site is cleared (null is honest, the next refresh or Ticketmaster refills it).
     Affiliate wrappers (*.evyy.net ...?u=<url>) are unwrapped to the plain ticket link.
     Also: one entry that lists both sets ("7:00 PM & 9:30 PM") plus a second entry for one of those sets ("7:00 PM",
     usually Ticketmaster's): the single-set copy merges into the combined one (which picks up its tmId).
  3. Backwards price ranges ("$65–$55"): the refresh updated the "from" price but not the old "to"; the "to" is dropped.
  4. Venue aliases: one room listed under two names splits it on the Venues tab (VENUE_ALIAS, official name wins).
  5. Placeholder venues ("LA venue (see tickets)", "Venue TBA"): promoter lists like Insomniac's name the city but not
     the room, and the refresh pinned them to the city center (fake drive times). If the same show is already listed
     at a real venue in that city on that day (same first two words of the title), the placeholder copy is dropped
     (its official link replaces a venue-list / Google-search link on the real one). Otherwise its pin is cleared.
  6. Wrong room (TM_ROOMS): shows Ticketmaster puts in Segerstrom Hall that we filed under the Concert Hall move to the
     right hall, and the copies that were listed in both halls merge (step 1).
Never invents anything and never renames an id. Prints one summary line (used in the commit message).
Usage: python3 scripts/tidy.py events.json"""
import json, os, re, sys, unicodedata, urllib.parse

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from refresh_core import TM_ROOMS

PATH = sys.argv[1] if len(sys.argv) > 1 else "events.json"
BANNED = ("theater.guide", "karlobag", "eventworld", "concerts50", "technoairlines", "catchmovement", "developer.songkick.com")
# other spelling -> official name (checked against the venue's own site)
VENUE_ALIAS = {"Cal Coast Credit Union Amphitheater": "Cal Coast Credit Union Open Air Theatre"}   # as.sdsu.edu/calcoast
PLACEHOLDER = re.compile(r"(?i)see tickets|venue tba|\btba\b|to be announced|secret location")
PRICE_FIELDS = ("priceFrom", "priceTo", "priceAsOf", "priceSrc", "priceWas", "priceChangedAt")


def norm(s): return re.sub(r"[^a-z0-9]+", "", str(s or "").lower())
def tnorm(t): return norm(re.sub(r"(?i)\bdoors?\b\s*(open\s*)?(at\s*)?", "", str(t or "")))
def act(t):   # "Jersey Boys (Touring)" = "Jersey Boys", "Folklórico" = "Folklorico"
    t = unicodedata.normalize("NFKD", re.sub(r"(?i)\(touring\)", "", str(t or "")))
    return norm(t) or str(t)
def host(u):
    try: return (urllib.parse.urlparse(u).hostname or "").lower()
    except Exception: return ""
def banned(s): s = str(s or "").lower(); return any(b in s for b in BANNED)
def fallback(e):
    q = " ".join(str(x) for x in (e.get("title"), e.get("venue"), e.get("city"), e.get("start"), "tickets") if x)
    return "https://www.google.com/search?q=" + urllib.parse.quote_plus(q)


def unwrap(u):
    """*.evyy.net/c/...?u=https%3A%2F%2Fwww.ticketmaster.com%2F... -> the plain ticket URL"""
    if not host(u).endswith("evyy.net"): return u
    inner = urllib.parse.parse_qs(urllib.parse.urlparse(u).query).get("u", [""])[0]
    return inner if inner.startswith("http") else u


CLOCK = re.compile(r"(\d{1,2})(?::(\d\d))?\s*([ap])\.?\s?m\b", re.I)
DOORS = re.compile(r"doors?\s*(?:open\s*)?(?:at\s*)?\d{1,2}(?::\d\d)?\s*[ap]\.?\s?m\b", re.I)
def set_times(t):   # '7:00 PM & 9:30 PM' -> {1140, 1290}; doors times don't count
    return {(int(h) % 12 + (12 if a.lower() == "p" else 0)) * 60 + int(m or 0) for h, m, a in CLOCK.findall(DOORS.sub("", str(t or "")))}


def head2(t): return [norm(w) for w in str(t or "").split()[:2]]
def weak_url(u): return not u or "google.com/search" in u or re.search(r"gametime\.co/[^/]+/venues/|/venues?/[^/]*$", u)


def placeholders(evs, drop):
    """step 5: placeholder-venue copies of shows we already list at the real venue are dropped; the rest lose the fake pin"""
    dropped = unpinned = 0
    real = {}
    for i, e in enumerate(evs):
        if e.get("start") and not PLACEHOLDER.search(str(e.get("venue") or "")):
            real.setdefault((norm(e.get("city")), e["start"]), []).append(i)
    for i, e in enumerate(evs):
        if i in drop or not PLACEHOLDER.search(str(e.get("venue") or "")): continue
        h = head2(e.get("title"))
        twin = next((j for j in real.get((norm(e.get("city")), e.get("start")), []) if j not in drop and head2(evs[j].get("title")) == h), None)
        if twin is not None:
            if weak_url(evs[twin].get("url")) and not weak_url(e.get("url")): evs[twin]["url"] = e["url"]
            merge_into(evs, twin, i, drop); dropped += 1
        elif e.get("lat") is not None or e.get("lon") is not None:
            e["lat"] = e["lon"] = None; unpinned += 1
    return dropped, unpinned


def fix_rooms(evs):
    """step 6. A show with no Ticketmaster room name moves only when the same act is also listed in the right hall at the
    same time, or it's a Broadway tour. Orchestras are never moved."""
    hall, wrong = "Segerstrom Hall", "Segerstrom Concert Hall"
    pin = next(((e["lat"], e["lon"]) for e in evs if e.get("venue") == hall and e.get("lat") is not None), None)
    there = {(act(e.get("title")), e.get("start"), tnorm(e.get("time"))) for e in evs if e.get("venue") == hall}
    moved = 0
    for e in evs:
        if e.get("venue") != wrong: continue
        title = str(e.get("title") or "")
        room = TM_ROOMS.get(e.get("tmVenue"))
        if room is None and not e.get("tmVenue") and not re.search(r"(?i)symphony|philharmonic|orchestra", title):
            if "(touring)" in title.lower() or (act(title), e.get("start"), tnorm(e.get("time"))) in there: room = hall
        if room != hall: continue
        e["venue"] = hall; moved += 1
        if pin: e["lat"], e["lon"] = pin
    return moved


def merge_into(evs, keep, i, drop):
    a, b = evs[keep], evs[i]
    if b.get("priceFrom") is not None and a.get("priceFrom") is not None and str(b.get("priceAsOf") or "") > str(a.get("priceAsOf") or ""):
        for k in PRICE_FIELDS + ("priceEst", "priceKind"): a[k] = b.get(k)   # both have a price: the newer one wins
    if b.get("id"): a["aka"] = sorted(set(a.get("aka") or []) | {b["id"]} | set(b.get("aka") or []))   # stars move over (app.js)
    for k, v in evs[i].items():
        if evs[keep].get(k) in (None, "", []) and v not in (None, "", []): evs[keep][k] = v
    drop.add(i)


def score(e):   # which duplicate to keep: a real (non-doors) time, then more filled fields, then the plainer id
    t = str(e.get("time") or "")
    return (bool(t) and not re.search(r"(?i)doors", t), bool(t), sum(v not in (None, "", []) for v in e.values()), -len(str(e.get("id"))))


def main():
    data = json.load(open(PATH))
    evs = data.get("events", [])
    links = prices = ranges = 0
    venues = 0
    for e in evs:
        if e.get("venue") in VENUE_ALIAS: e["venue"] = VENUE_ALIAS[e["venue"]]; venues += 1
        u = e.get("url") or ""
        if u:
            w = unwrap(u)
            if w != u: e["url"] = u = w; links += 1
            if banned(host(u)): e["url"] = fallback(e); links += 1
        if isinstance(e.get("priceFrom"), (int, float)) and isinstance(e.get("priceTo"), (int, float)) and e["priceTo"] < e["priceFrom"]:
            e["priceTo"] = None; ranges += 1   # the refresh moved "from" but left an old "to": "$65–$55" helps no one
        if banned(e.get("priceSrc")):
            for k in PRICE_FIELDS: e[k] = None
            prices += 1

    rooms = fix_rooms(evs)

    drop = set()
    ph_dropped, ph_unpinned = placeholders(evs, drop)

    groups = {}
    for i, e in enumerate(evs):
        if i in drop: continue
        if e.get("recurrence") or not e.get("start"): continue
        groups.setdefault((norm(e.get("venue")), e["start"], act(e.get("title"))), []).append(i)
    for idx in groups.values():
        if len(idx) < 2: continue
        # split into shows by time; an entry with no time joins the group only when there is exactly one timed show
        timed = {}
        for i in idx:
            if evs[i].get("time"): timed.setdefault(tnorm(evs[i]["time"]), []).append(i)
        untimed = [i for i in idx if not evs[i].get("time")]
        sets = list(timed.values())
        if untimed:
            if len(sets) == 1: sets[0] += untimed
            elif not sets: sets = [untimed]
        for s in sets:
            if len(s) < 2: continue
            keep = max(s, key=lambda i: score(evs[i]))
            for i in s:
                if i != keep: merge_into(evs, keep, i, drop)
        # a "7 & 9" entry swallows a separate entry for one of its own sets
        both = [i for i in idx if i not in drop and len(set_times(evs[i].get("time"))) >= 2]
        for c in both:
            for i in idx:
                if i == c or i in drop or i in both: continue
                ts = set_times(evs[i].get("time"))
                if len(ts) == 1 and ts <= set_times(evs[c]["time"]): merge_into(evs, c, i, drop)
    if drop: data["events"] = [e for i, e in enumerate(evs) if i not in drop]

    msg = f"tidy: {len(drop) - ph_dropped} duplicates merged, {links} links fixed, {prices} banned-source prices cleared, {ranges} backwards price ranges fixed, {venues} venue names fixed, {rooms} shows moved to the right hall, {ph_dropped} placeholder-venue copies dropped, {ph_unpinned} placeholder pins cleared"
    if drop or ph_unpinned or links or prices or ranges or venues or rooms:
        json.dump(data, open(PATH, "w"), separators=(",", ":"), ensure_ascii=False)
    print(msg)


if __name__ == "__main__":
    main()
