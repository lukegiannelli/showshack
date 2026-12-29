#!/usr/bin/env python3
"""The daily refresh, as code (Dec 2026 rework). Runs in GitHub Actions; free; no new keys required.

Stages, in order:
  1. Venue feeds   each venue's own calendar read as data (scripts/feeds.py: The Events Calendar REST, iCal, JSON-LD).
                   Matches shows we list (same venue, same date, same act) and upgrades their link to the show's own
                   page, fills a missing time, and fills a missing price from the venue (face value). Adds shows we're
                   missing only on nights we list nothing at that venue.
  2. Ticketmaster  scripts/tm_prices.run: prices, times, on-sale dates, cancellations, genres, Ticketmaster's event page
                   in place of a search / venue / resale link, and shows we're missing at venues we list.
                   Needs the TM_API_KEY secret (already set); skipped without it.
  3. Clean up      one venue record per venue (city, pin from our own data), one show per act per night across venues,
                   genres from the seller's labels (title words only as a last resort), every price labeled face /
                   resale / estimate (priceKind), and no shows that already ended.
  4. Safety        refuses to write if the show count drops by more than 15% (past shows aside) or the file won't parse.

Usage:
  python3 scripts/ingest.py events.json                       # full run, writes events.json
  python3 scripts/ingest.py events.json --dry-run --report r.md   # changes nothing, writes a report
  flags: --add (also add shows the feeds list that we don't; off by default) --no-feeds --no-tm --today YYYY-MM-DD --venues N (first N venues, for a quick test) --sources venue-sources.json

What stays with the Claude routine (scripts/refresh-extra.md): venues with no feed, Instagram-only spots, and the
community kinds (open mics, sound baths, volunteer days, drum circles). The report lists which venues have no feed.
"""
import argparse, copy, json, os, re, sys, time
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import feeds
import refresh_core as rc

HORIZON_DAYS = 280
ADD_MAX, ADD_PER_VENUE = 150, 25
NOT_A_SHOW = re.compile(r"\bclosed\b|private (event|party)|\bwrestling\b", re.I)   # calendar notices, not concerts
MAX_DROP = 0.15
WORKERS = 8


def tm_mod():
    import tm_prices
    return tm_prices


def la_today():
    return datetime.now(ZoneInfo("America/Los_Angeles")).date()


def act_ok(ev, s):
    """Same act? Reuses Ticketmaster's matcher (title + artists, word overlap) so both stages agree."""
    return tm_mod().title_ok(ev, {"name": s["title"], "artists": []})


# ---------------------------------------------------------------- stage 1: venue feeds
def pages(v):
    """Where to read a venue: its own site first (venue-sources.json "site"), then its listed calendar."""
    out = []
    for u in (v.get("site"), v.get("calendar")):
        if u and u not in out:
            out.append(u)
    return out


def read_all_feeds(venues, today, log):
    """Read every venue calendar, one worker per site (so one site never gets two requests at once)."""
    by_site = {}
    for v in venues:
        by_site.setdefault(feeds._site(pages(v)[0] if pages(v) else ""), []).append(v)

    def work(vs):
        f, out = feeds.Fetcher(log), []
        for v in vs:
            t0 = time.time()
            try:
                shows, how = feeds.read_venue(pages(v), f, today, v["name"])
            except Exception as e:   # one broken site never stops the run
                shows, how = [], f"error: {type(e).__name__}"
            out.append((v, shows, how, round(time.time() - t0, 1)))
        return out

    res = []
    with ThreadPoolExecutor(WORKERS) as ex:
        for chunk in ex.map(work, by_site.values()):
            res += chunk
    return res


def apply_feed(data, reg, v, shows, today, stats, counters, add=False):
    evs = data["events"]
    last = (date.fromisoformat(today) + timedelta(days=HORIZON_DAYS)).isoformat()
    r = reg.get(v["name"]) or {}
    vkey = rc.norm(v["name"])
    mine = {}
    for e in evs:
        if rc.norm(e.get("venue")) == vkey and e.get("start"):
            mine.setdefault(e["start"], []).append(e)
    ids = counters["ids"]
    junk = tm_mod().JUNK
    st = {"read": 0, "matched": 0, "links": 0, "times": 0, "prices": 0, "added": 0}
    for s in shows:
        if not s["start"] or s["start"] < today or s["start"] > last or not s["title"] or junk.search(s["title"]) or NOT_A_SHOW.search(s["title"]):
            continue
        st["read"] += 1
        hits = [e for e in mine.get(s["start"], []) if act_ok(e, s)]
        if hits:
            st["matched"] += 1
            for e in hits:
                if s["url"] and rc.better_link(e.get("url"), s["url"], r.get("calendar")):
                    e["url"] = s["url"]; st["links"] += 1
                if s["time"] and not str(e.get("time") or "").strip() and len(hits) == 1:
                    e["time"], e["timeSrc"] = s["time"], "venue"; st["times"] += 1
                if s["priceFrom"] is not None and (e.get("priceFrom") is None or e.get("priceEst")):
                    e["priceFrom"], e["priceTo"], e["priceEst"] = int(round(s["priceFrom"])), (int(round(s["priceTo"])) if s["priceTo"] else None), False
                    e["priceSrc"], e["priceAsOf"] = ("seller" if s.get("via") == "seller page" else "venue"), today; st["prices"] += 1
                if s["status"] in ("sold out", "cancelled") and e.get("status") != s["status"]:
                    e["status"] = s["status"]
                if e.get("kind") in rc.MUSIC_KINDS and not e.get("genres") and s["genres"]:
                    g = rc.genres_for(*s["genres"])
                    if g:
                        e["genres"] = g
                e["updatedAt"] = today
            continue
        # a show we don't list: add it only on a night we list nothing at this venue (so a show we list under another
        # title can't be added twice) and only when we know what kind of show it is
        if mine.get(s["start"]) or counters["added"] >= ADD_MAX or st["added"] >= ADD_PER_VENUE or s["status"] == "cancelled":
            continue
        kind = s["kind"] or (r.get("kinds")[0] if len(r.get("kinds") or []) == 1 else None)
        if not kind or not s["url"] or rc.link_rank(s["url"], r.get("calendar")) < 3:
            continue
        if not (add or v.get("add")):   # first dry run (Dec 2026) found most "missing" shows on district and city calendars were art
            # walks, classes and markets, so adding is off unless the venue has "add": true in venue-sources.json (or --add)
            counters.setdefault("would_add", []).append(f"{v['name']} · {s['start']} · {s['title'][:60]}")
            st["added_off"] = st.get("added_off", 0) + 1
            continue
        eid = rc.new_id(s["title"], v["name"], s["start"], ids)
        ids.add(eid)
        pin = r.get("pin")
        e = {"id": eid, "title": s["title"], "artists": [], "kind": kind,
             "genres": rc.genres_for(*s["genres"]) if kind in rc.MUSIC_KINDS else [],
             "venue": r.get("name") or v["name"], "city": r.get("city") or v.get("city"),
             "lat": pin[0] if pin else None, "lon": pin[1] if pin else None,
             "start": s["start"], "end": None, "time": s["time"],
             "priceFrom": int(round(s["priceFrom"])) if s["priceFrom"] is not None else None,
             "priceTo": int(round(s["priceTo"])) if s["priceTo"] else None, "priceEst": False, "priceAvg": None,
             "priceNote": None, "priceAsOf": today if s["priceFrom"] is not None else None,
             "priceSrc": "venue" if s["priceFrom"] is not None else None, "priceWas": None, "priceChangedAt": None,
             "onSaleAt": None, "ages": None, "note": None, "url": s["url"],
             "status": s["status"] or "on sale", "updatedAt": today, "addedAt": today, "src": "venue-feed"}
        if not pin and e["city"]:
            e["addr"] = f"{e['venue']}, {e['city']}, CA"   # the geocoder fills the pin from OpenStreetMap
        evs.append(e)
        mine.setdefault(s["start"], []).append(e)
        st["added"] += 1; counters["added"] += 1
    for k in st:
        stats[k] = stats.get(k, 0) + st[k]
    return st


# ---------------------------------------------------------------- stage 3: clean up
def clean_up(data, reg, today, rep):
    evs = data["events"]
    fixes = Counter()
    for e in evs:
        for what in reg.fix(e):
            fixes[what] += 1
        if e.get("kind") in ("concert", "club", "festival") and not e.get("genres"):
            g = rc.title_genres(e.get("title"))
            if g:
                e["genres"] = g; fixes["genre from title"] += 1
        # the old map put country in "indie" and R&B in "jazz"; a show whose genres were only ever "indie" or "jazz"
        # keeps them (we can't tell), the Ticketmaster stage re-tags the ones it can match
        k = rc.price_kind(e)
        if e.get("priceKind") != k:
            if k is None:
                e.pop("priceKind", None)
            else:
                e["priceKind"] = k
    evs, merged, unsure = rc.dedupe_across_venues(evs, reg)
    evs, past = rc.drop_past(evs, today)
    data["events"] = evs
    rep["fixes"], rep["merged"], rep["unsure"], rep["past"] = dict(fixes), merged, unsure, past


# ---------------------------------------------------------------- report
def link_mix(evs, reg):
    c = Counter()
    for e in evs:
        if e.get("kind") in ("concert", "comedy", "theater", "festival", "club") and not e.get("recurrence"):
            c[rc.RANK_NAMES[rc.link_rank(e.get("url"), (reg.get(e.get("venue")) or {}).get("calendar"))]] += 1
    return c


def write_report(path, rep):
    L = [f"# Daily refresh {'dry run' if rep['dry'] else 'run'} · {rep['today']}", ""]
    L.append(f"Shows: {rep['n0']} before, {rep['n1']} after ({len(rep['past'])} past shows removed, "
             f"{rep['feed_stats'].get('added', 0)} added from venue feeds, {len(rep['merged'])} cross-venue duplicates merged).")
    if rep.get("tm"):
        L.append(f"Ticketmaster: {rep['tm']}")
    L += ["", "## Ticket links (shows, not series)", "", "| link | before | after |", "|---|---|---|"]
    for k in ("seller event page", "event page", "resale event page", "venue page", "search", "none"):
        L.append(f"| {k} | {rep['links0'].get(k, 0)} | {rep['links1'].get(k, 0)} |")
    L += ["", "## Prices", "", "| kind | after |", "|---|---|"]
    for k, n in sorted(rep["kinds"].items(), key=lambda x: -x[1]):
        L.append(f"| {k} | {n} |")
    fs = rep["feed_stats"]
    L += ["", "## Venue feeds", "",
          f"{rep['feed_ok']} of {rep['feed_tried']} venue calendars had a feed. From them: {fs.get('read', 0)} upcoming shows read, "
          f"{fs.get('matched', 0)} matched shows we list, {fs.get('links', 0)} links upgraded, {fs.get('times', 0)} times filled, "
          f"{fs.get('prices', 0)} prices filled, {fs.get('added', 0)} shows added.", "",
          "How venues were read: " + ", ".join(f"{k} {n}" for k, n in sorted(rep.get("methods", {}).items(), key=lambda x: -x[1])) + ".", "",
          "| venue | how | shows | matched | links | added | secs |", "|---|---|---|---|---|---|---|"]
    for row in sorted(rep["feed_rows"], key=lambda x: (-x[2], x[0])):
        L.append("| " + " | ".join(str(x) for x in row) + " |")
    if rep.get("would_add"):
        L += ["", f"## Shows the feeds list that we don't ({len(rep['would_add'])}, not added: adding is off)", ""]
        L += [f"- {x}" for x in rep["would_add"][:80]]
    L += ["", "## Clean-up", ""]
    for k, n in sorted(rep["fixes"].items()):
        L.append(f"- {k}: {n}")
    L.append(f"- cross-venue duplicates merged: {len(rep['merged'])}")
    for a, b in rep["merged"][:60]:
        L.append(f"  - {a} → kept {b}")
    L.append(f"- same act, same night, two venues, couldn't tell which is right (left for a person): {len(rep['unsure'])}")
    for a, b in rep["unsure"][:60]:
        L.append(f"  - {a} · {b}")
    L.append(f"- past shows removed: {len(rep['past'])}")
    if rep["errors"]:
        L += ["", "## Fetch errors (first 40)", ""] + [f"- {x}" for x in rep["errors"][:40]]
    open(path, "w", encoding="utf-8").write("\n".join(L) + "\n")


# ---------------------------------------------------------------- main
def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("events", nargs="?", default="events.json")
    ap.add_argument("--sources", default="venue-sources.json")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--report")
    ap.add_argument("--no-feeds", action="store_true")
    ap.add_argument("--no-tm", action="store_true")
    ap.add_argument("--today")
    ap.add_argument("--venues", type=int, default=0)
    ap.add_argument("--add", action="store_true", help="also add shows the feeds list that we don't (off by default)")
    a = ap.parse_args(argv)

    today = a.today or la_today().isoformat()
    data = json.load(open(a.events, encoding="utf-8"))
    sources = json.load(open(a.sources, encoding="utf-8"))
    before = copy.deepcopy(data["events"])
    reg = rc.Registry(sources, data["events"])
    rep = {"dry": a.dry_run, "today": today, "n0": len(before), "links0": link_mix(before, reg), "errors": [],
           "feed_stats": {}, "feed_rows": [], "feed_ok": 0, "feed_tried": 0}

    if not a.no_feeds:
        venues = [v for v in sources.get("venues", []) if pages(v)]
        if a.venues:
            venues = venues[:a.venues]
        counters = {"ids": {e.get("id") for e in data["events"]}, "added": 0}
        for v, shows, how, secs in read_all_feeds(venues, today, rep["errors"]):
            rep["feed_tried"] += 1
            st = apply_feed(data, reg, v, shows, today, rep["feed_stats"], counters, a.add) if shows else {}
            rep["feed_ok"] += bool(shows)
            rep.setdefault("methods", Counter())[how if shows else "none: " + how] += 1
            # per-venue read log for the owner panel's venue health: the last day a feed gave shows, and how
            vr = data.setdefault("venueReads", {}).setdefault(v["name"], {})
            vr.update({"how": how if shows else "none: " + how, "checked": today})
            if shows:
                vr.update({"lastRead": today, "shows": len(shows)})
            rep["feed_rows"].append((v["name"], how, st.get("read", 0), st.get("matched", 0), st.get("links", 0),
                                     st.get("added", 0) or (f"({st['added_off']} off)" if st.get("added_off") else 0), secs))
        rep["would_add"] = counters.get("would_add", [])

    if not a.no_tm and os.environ.get("TM_API_KEY", "").strip():
        tm = tm_mod()
        tm.KEY = os.environ["TM_API_KEY"].strip()
        rep["tm"] = tm.run(data)

    clean_up(data, reg, today, rep)
    evs = data["events"]
    rep["n1"], rep["links1"] = len(evs), link_mix(evs, reg)
    rep["kinds"] = Counter(e.get("priceKind") or "no price" for e in evs)

    # safety: a run that loses lots of shows is a broken run, not a quiet week
    kept_before = rep["n0"] - len(rep["past"])
    s = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    ok = len(json.loads(s)["events"]) == len(evs) and len(evs) >= kept_before * (1 - MAX_DROP)
    ok = ok and len({e["id"] for e in evs}) == len(evs)
    data["ingestNote"] = (f"Refresh: {rep['feed_ok']}/{rep['feed_tried']} venue feeds, {rep['feed_stats'].get('links', 0)} links upgraded, "
                          f"{rep['feed_stats'].get('added', 0)} added, {len(rep['merged'])} duplicates merged, {len(rep['past'])} past removed.")
    if a.report:
        write_report(a.report, rep)
    print(data["ingestNote"])
    if not ok:
        print(f"SAFETY STOP: {len(evs)} shows after vs {kept_before} before (past aside), or duplicate ids. Nothing written.")
        return 2
    if not a.dry_run:
        data["ingestRun"] = datetime.now(timezone.utc).isoformat(timespec="seconds")
        s = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
        open(a.events, "w", encoding="utf-8").write(s)
    return 0


if __name__ == "__main__":
    sys.exit(main())
