#!/usr/bin/env python3
"""Daily clean-up of events.json, run by the Ticketmaster job (tm-prices.yml) after every refresh.
Fixes the mistakes the refresh rules forbid but that still slip through, so they don't sit on the site:
  1. Duplicates: the same show listed twice at one venue on one day (same title), where one copy has no time or the
     two times only differ by "Doors". Keeps one copy (the one with a real time, then the shorter id), fills its empty
     fields from the other. Early + late sets (two different times) are two shows and stay.
  2. Banned sources (the refresh's URL RULE): a ticket link on a banned site becomes the Google-search fallback;
     a price taken from a banned site is cleared (null is honest, the next refresh or Ticketmaster refills it).
     Affiliate wrappers (*.evyy.net ...?u=<url>) are unwrapped to the plain ticket link.
  3. Backwards price ranges ("$65–$55"): the refresh updated the "from" price but not the old "to"; the "to" is dropped.
Never invents anything and never renames an id. Prints one summary line (used in the commit message).
Usage: python3 scripts/tidy.py events.json"""
import json, re, sys, urllib.parse

PATH = sys.argv[1] if len(sys.argv) > 1 else "events.json"
BANNED = ("theater.guide", "karlobag", "eventworld", "concerts50", "technoairlines", "catchmovement", "developer.songkick.com")
PRICE_FIELDS = ("priceFrom", "priceTo", "priceAsOf", "priceSrc", "priceWas", "priceChangedAt")


def norm(s): return re.sub(r"[^a-z0-9]+", "", str(s or "").lower())
def tnorm(t): return norm(re.sub(r"(?i)\bdoors?\b\s*(open\s*)?(at\s*)?", "", str(t or "")))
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


def score(e):   # which duplicate to keep: a real (non-doors) time, then more filled fields, then the plainer id
    t = str(e.get("time") or "")
    return (bool(t) and not re.search(r"(?i)doors", t), bool(t), sum(v not in (None, "", []) for v in e.values()), -len(str(e.get("id"))))


def main():
    data = json.load(open(PATH))
    evs = data.get("events", [])
    links = prices = ranges = 0
    for e in evs:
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

    groups = {}
    for i, e in enumerate(evs):
        if e.get("recurrence") or not e.get("start"): continue
        groups.setdefault((norm(e.get("venue")), e["start"], norm(e.get("title"))), []).append(i)
    drop = set()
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
                if i == keep: continue
                for k, v in evs[i].items():
                    if evs[keep].get(k) in (None, "", []) and v not in (None, "", []): evs[keep][k] = v
                drop.add(i)
    if drop: data["events"] = [e for i, e in enumerate(evs) if i not in drop]

    msg = f"tidy: {len(drop)} duplicates merged, {links} links fixed, {prices} banned-source prices cleared, {ranges} backwards price ranges fixed"
    if drop or links or prices or ranges:
        json.dump(data, open(PATH, "w"), separators=(",", ":"), ensure_ascii=False)
    print(msg)


if __name__ == "__main__":
    main()
