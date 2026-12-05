#!/usr/bin/env python3
"""Instagram watcher: reads recent posts from the accounts in ig-watch.json and lists the ones that look like a show
announcement in ig-inbox.json. It never touches events.json: the daily refresh (scripts/refresh-extra.md, "Instagram
inbox") or Luke decides what goes on the site.

How it reads Instagram: Meta's Business Discovery API (the only allowed way; Instagram blocks scraping). It can read
public posts of Business or Creator accounts, which is what promoters and venues use. Personal accounts can't be read.
Needs two repo secrets, set once by Luke (free, see docs/instagram.md):
  IG_USER_ID  the Instagram user id of Luke's own Business/Creator account
  IG_TOKEN    a long-lived access token for a Meta app with instagram_basic + pages_show_list (+ business_management)
Without them it prints a line and exits 0, like the Ticketmaster job without TM_API_KEY.

Usage: python3 scripts/ig_watch.py            (live)
       python3 scripts/ig_watch.py --selftest (checks the caption parser, no network)"""
import json, os, re, sys, urllib.parse, urllib.request
from datetime import date, datetime, timedelta, timezone

API = "https://graph.facebook.com/v25.0"
LOOKBACK_DAYS = 21      # posts older than this are skipped
HORIZON_DAYS = 120      # dates further out than this are ignored (usually anniversaries, "since 2019", etc.)
MONTHS = {m: i + 1 for i, m in enumerate(["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"])}
MON_RE = r"(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?"
DATE_RES = [
    re.compile(MON_RE + r"\s+(\d{1,2})(?:st|nd|rd|th)?\b", re.I),             # Dec 14, December 14th
    re.compile(r"\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?" + MON_RE, re.I),    # 14 Dec, 14th of December
    re.compile(r"\b(\d{1,2})[/.](\d{1,2})(?:[/.](\d{2,4}))?\b"),               # 12/14, 12.14, 12/14/26
]
TIME_RE = re.compile(r"\b(\d{1,2})(?::(\d\d))?\s*(am|pm|a\.m\.|p\.m\.)", re.I)
PRICE_RE = re.compile(r"\$\s?(\d{1,4})(?:\.\d\d)?")
FREE_RE = re.compile(r"\bfree\b(?!\s*(?:parking|water|merch|shirt|drink|giveaway))", re.I)


def year_for(m, d, today):
    """The next time month m / day d happens, counting today."""
    for y in (today.year, today.year + 1):
        try:
            x = date(y, m, d)
        except ValueError:
            return None
        if x >= today:
            return x
    return None


def find_dates(text, today):
    out = set()
    for i, rx in enumerate(DATE_RES):
        for g in rx.findall(text or ""):
            try:
                if i == 0: m, d, y = MONTHS[g[0][:3].lower()], int(g[1]), None
                elif i == 1: m, d, y = MONTHS[g[1][:3].lower()], int(g[0]), None
                else:
                    m, d = int(g[0]), int(g[1])
                    y = int(g[2]) if g[2] else None
                    if y is not None and y < 100: y += 2000
            except (KeyError, ValueError):
                continue
            if not (1 <= m <= 12 and 1 <= d <= 31):
                continue
            if y:
                try: x = date(y, m, d)
                except ValueError: continue
                if x < today: continue
            else:
                x = year_for(m, d, today)
            if x and (x - today).days <= HORIZON_DAYS:
                out.add(x.isoformat())
    return sorted(out)


def find_times(text):
    seen = []
    for h, mi, ap in TIME_RE.findall(text or ""):
        h = int(h)
        if not 1 <= h <= 12: continue
        t = f"{h}:{mi or '00'} {'PM' if ap.lower().startswith('p') else 'AM'}"
        if t not in seen: seen.append(t)
    return seen


def find_price(text):
    if FREE_RE.search(text or ""): return 0
    ps = [int(p) for p in PRICE_RE.findall(text or "") if 0 < int(p) < 1000]
    return min(ps) if ps else None


def norm(s): return re.sub(r"[^a-z0-9]+", "", str(s or "").lower())


def already_listed(evs, acct, d):
    """Id of a show we already list at this account's venue on this date, else None."""
    v = norm(acct.get("venue"))
    for e in evs:
        if e.get("start") != d: continue
        if v and norm(e.get("venue")) == v: return e.get("id")
    return None


def fetch(handle, uid, token):
    fields = (f"business_discovery.username({handle})"
              "{username,name,media.limit(12){caption,permalink,timestamp,media_type}}")
    url = f"{API}/{uid}?" + urllib.parse.urlencode({"fields": fields, "access_token": token})
    with urllib.request.urlopen(url, timeout=30) as r:
        return json.load(r).get("business_discovery", {})


def main():
    uid, token = os.environ.get("IG_USER_ID"), os.environ.get("IG_TOKEN")
    if not (uid and token):
        print("Instagram: no IG_USER_ID / IG_TOKEN secrets yet, skipped (see docs/instagram.md)."); return
    watch = json.load(open("ig-watch.json")).get("accounts", [])
    evs = json.load(open("events.json")).get("events", [])
    try: inbox = json.load(open("ig-inbox.json"))
    except (OSError, ValueError): inbox = {}
    old = {it["permalink"]: it for it in inbox.get("items", []) if it.get("permalink")}
    today = datetime.now(timezone.utc).astimezone().date()
    since = datetime.now(timezone.utc) - timedelta(days=LOOKBACK_DAYS)
    items, read, failed = [], 0, []
    for a in watch:
        h = str(a.get("handle", "")).lstrip("@").strip()
        if not h: continue
        try:
            bd = fetch(h, uid, token); read += 1
        except Exception as ex:   # private, personal (not Business/Creator), renamed or rate-limited
            failed.append(f"@{h} ({str(ex)[:60]})"); continue
        for p in (bd.get("media") or {}).get("data", []):
            ts = p.get("timestamp") or ""
            try: posted = datetime.strptime(ts[:19], "%Y-%m-%dT%H:%M:%S").replace(tzinfo=timezone.utc)
            except ValueError: continue
            if posted < since: continue
            cap = p.get("caption") or ""
            dates = find_dates(cap, today)
            if not dates: continue
            prev = old.get(p.get("permalink"), {})
            items.append({"handle": h, "venue": a.get("venue"), "city": a.get("city"), "kind": a.get("kind"),
                          "permalink": p.get("permalink"), "posted": ts[:10], "dates": dates, "times": find_times(cap),
                          "price": find_price(cap), "caption": cap[:700],
                          "listed": {d: already_listed(evs, a, d) for d in dates},
                          "status": prev.get("status", "new")})   # the refresh sets added / noted / not-a-show
    items.sort(key=lambda x: (x["dates"][0], x["handle"]))
    out = {"checked": today.isoformat(), "accounts": len(watch), "read": read, "failed": failed, "items": items}
    json.dump(out, open("ig-inbox.json", "w"), ensure_ascii=False, indent=1)
    new = sum(1 for i in items if i["status"] == "new" and not all(i["listed"].values()))
    print(f"Instagram: {read}/{len(watch)} accounts read, {len(items)} posts with dates, {new} to review"
          + (f", failed: {', '.join(failed)}" if failed else ""))


def selftest():
    t = date(2026, 12, 5)
    cases = [("THIS SATURDAY Dec 12th 9pm-2am · $15 presale", ["2026-12-12"], ["9:00 PM", "2:00 AM"], 15),
             ("NYE 12/31 doors 8:30pm FREE before 10", ["2026-12-31"], ["8:30 PM"], 0),
             ("Jan 9 + January 23rd at the shack, $20/$25", ["2027-01-09", "2027-01-23"], [], 20),
             ("Thank you for an amazing Nov 28!", [], [], None),
             ("Since 2019 we've thrown 100 parties · free parking", [], [], None)]
    bad = 0
    for cap, d, tm, pr in cases:
        got = (find_dates(cap, t), find_times(cap), find_price(cap))
        ok = got == (d, tm, pr); bad += not ok
        print(("ok  " if ok else "BAD ") + cap, "->", got)
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    selftest() if "--selftest" in sys.argv else main()
