#!/usr/bin/env python3
"""Find each venue's own website and its calendar page, and write it to venue-sources.json as "site".

Why: about half the venues list a resale or ticket-seller page (Gametime, Vivid Seats, Live Nation) as their calendar.
The daily refresh reads a venue's own site first, so the venue's own show pages and box-office links win.

Trust rules (nothing here is a guess that reaches the site):
  - A candidate comes from our own data (ticket links in events.json on the venue's own domain, seen on 2+ shows)
    or from the short CANDIDATES list below. Either way it is only a candidate.
  - --check fetches it and keeps it only when the page names the venue (its distinctive words in the page title or
    site name) and the address didn't send us to another domain. A candidate that fails is dropped, not "fixed".
  - It then tries the site's calendar paths (/events, /calendar, /shows) and keeps the page with the most shows
    it can read. Pages are fetched politely (robots.txt, one request per second per site).

Usage:
  python3 scripts/venue_sites.py --check --out venue-sites.json          # find + verify, write results only
  python3 scripts/venue_sites.py --apply venue-sites.json [--sources F]  # copy verified sites into venue-sources.json
"""
import argparse, json, os, re, sys, time, urllib.error, urllib.parse, urllib.request
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from datetime import date

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import feeds, refresh_core as rc

# Candidates only. Each is checked against the live page before it is used; one that doesn't name the venue is dropped.
CANDIDATES = {
    "Agua Caliente Casino": ["https://www.aguacaliente.com/"],
    "Pappy & Harriet's": ["https://pappyandharriets.com/"],
    "Fox Performing Arts Center": ["https://www.foxriversidelive.com/"],
    "Morongo Casino Resort": ["https://www.morongocasinoresort.com/"],
    "Ontario Improv": ["https://improv.com/ontario/"],
    "Toyota Arena": ["https://www.toyota-arena.com/"],
    "Yaamava' Theater": ["https://yaamava.com/"],
    "Avalon Hollywood": ["https://avalonhollywood.com/"],
    "BMO Stadium": ["https://www.bmostadium.com/"],
    "Catalina Jazz Club": ["https://www.catalinajazzclub.com/"],
    "Crypto.com Arena": ["https://www.cryptoarena.com/"],
    "Dolby Theatre": ["https://dolbytheatre.com/"],
    "Echoplex": ["https://www.theecho.com/"],
    "El Rey Theatre": ["https://www.theelrey.com/"],
    "Fox Theater Pomona": ["https://www.foxpomona.com/"],
    "Gold-Diggers": ["https://www.golddiggersla.com/"],
    "Greek Theatre": ["https://www.lagreektheatre.com/"],
    "Hollywood Improv": ["https://improv.com/hollywood/"],
    "Hollywood Palladium": ["https://www.hollywoodpalladium.com/"],
    "Kia Forum": ["https://www.thekiaforum.com/"],
    "Largo at the Coronet": ["https://largo-la.com/"],
    "Laugh Factory": ["https://www.laughfactory.com/"],
    "Lodge Room": ["https://www.lodgeroomhlp.com/"],
    "Los Angeles Memorial Coliseum": ["https://www.lacoliseum.com/"],
    "Orpheum Theatre": ["https://www.laorpheum.com/"],
    "Rose Bowl Stadium": ["https://www.rosebowlstadium.com/"],
    "Shrine Expo Hall": ["https://www.shrineauditorium.com/"],
    "SoFi Stadium": ["https://www.sofistadium.com/"],
    "Teragram Ballroom": ["https://www.teragramballroom.com/"],
    "The Belasco": ["https://www.thebelasco.com/"],
    "The Fonda Theatre": ["https://www.fondatheatre.com/shows"],
    "The Glass House": ["https://www.theglasshouse.us/"],
    "The Ice House": ["https://www.icehousecomedy.com/"],
    "The Novo": ["https://www.thenovodtla.com/"],
    "The Roxy Theatre": ["https://www.theroxy.com/shows"],
    "The Viper Room": ["https://www.viperroom.com/"],
    "The Wiltern": ["https://www.wiltern.com/"],
    "Troubadour": ["https://www.troubadour.com/events"],
    "Whisky a Go Go": ["https://www.whiskyagogo.com/"],
    "YouTube Theater": ["https://www.youtubetheater.com/"],
    "Alex's Bar": ["https://www.alexsbar.com/"],
    "Honda Center": ["https://www.ocvibe.com/hondacenter/events"],
    "House of Blues Anaheim": ["https://www.houseofblues.com/anaheim/"],
    "The Parish, House of Blues": ["https://www.houseofblues.com/anaheim/"],
    "Intuit Dome": ["https://www.intuitdome.com/"],
    "Irvine Improv": ["https://improv.com/irvine/"],
    "The Observatory": ["https://www.observatoryoc.com/"],
    "Constellation Room, The Observatory": ["https://www.observatoryoc.com/"],
    "Garden Amphitheatre": ["https://www.gardenamp.com/"],
    "TIME Nightclub": ["https://www.timenightclub.com/"],
    "Yost Theater": ["https://www.yosttheater.com/"],
    "Belly Up Tavern": ["https://bellyup.com/"],
    "House of Blues San Diego": ["https://www.houseofblues.com/sandiego/"],
    "Humphreys Concerts by the Bay": ["https://www.humphreysconcerts.com/"],
    "Music Box": ["https://www.musicboxsd.com/"],
    "Observatory North Park": ["https://www.observatorysd.com/"],
    "Pechanga Arena": ["https://www.pechangaarenasd.com/"],
    "Soda Bar": ["https://www.sodabarmusic.com/"],
    "SOMA": ["https://www.somasandiego.com/"],
    "The Casbah": ["https://www.casbahmusic.com/"],
    "The American Comedy Co.": ["https://www.americancomedyco.com/"],
    "Quartyard": ["https://www.quartyardsd.com/"],
    "SD Civic Theatre": ["https://www.sandiegotheatres.org/"],
    "Snapdragon Stadium": ["https://www.snapdragonstadium.com/"],
    "Dynasty Typewriter": ["https://www.dynastytypewriter.com/"],
    "Hollywood Forever": ["https://hollywoodforever.com/"],
    "Genghis Cohen": ["https://www.genghiscohen.com/"],
    "Permanent Records Roadhouse": ["https://www.permanentrecordsroadhouse.com/"],
    "The Smell": ["https://www.thesmell.org/"],
    "Walt Disney Concert Hall": ["https://www.laphil.com/events/performances"],
    "Hollywood Bowl": ["https://www.hollywoodbowl.com/events/performances"],
    "Segerstrom Concert Hall": ["https://www.scfta.org/", "https://www.pacificsymphony.org/"],
    "Spotlight 29 Casino": ["https://www.spotlight29.com/"],
    "Soboba Casino Resort": ["https://www.soboba.com/"],
    "Fantasy Springs Resort Casino": ["https://www.fantasyspringsresort.com/"],
    "Sycuan Casino Resort": ["https://www.sycuan.com/"],
    "Academy LA": ["https://www.academy.la/"],
    "Exchange LA": ["https://www.exchangela.com/"],
    "Sound Nightclub": ["https://www.soundnightclub.com/"],
}
CAL_PATHS = ("", "events", "calendar", "shows", "events/", "calendar/")
# words that don't tell one venue from another
GENERIC = set("""the a an at of and la los angeles san diego hollywood theater theatre theatres hall club nightclub house
center centre arena stadium amphitheater amphitheatre ballroom room bar tavern lounge music live concerts casino resort
performing arts expo improv comedy memorial events north park sd oc new concert""".split())
NOT_OWN = feeds.SELLER_PAGES + feeds.NEVER_READ + feeds.NOT_A_VENUE_SITE + rc.RESALE + rc.PRIMARY + (
    "openmikes.org", "insomniac.com", "hive-pages.com", "veeps.com", "visitlongbeach.com", "solaguna.com", "yapsody.com")


def words(name):
    w = re.findall(r"[a-z0-9]+", name.lower().replace("'", ""))
    return [x for x in w if x not in GENERIC and len(x) >= 3]


def own_calendar(v):
    h = rc.host(v.get("calendar"))
    return bool(h) and not rc._on(h, NOT_OWN)


def from_our_data(events, venues):
    """{venue: [candidate URL]} from ticket links in events.json on a domain that's no seller's: 2+ shows, one domain."""
    seen = defaultdict(Counter)
    for e in events:
        u = e.get("url") or ""
        h = rc.host(u)
        if not h or rc._on(h, NOT_OWN) or rc.SEARCH.search(u):
            continue
        p = urllib.parse.urlparse(u)
        seg = (p.path.strip("/").split("/") + [""])[0]
        chain = seg if h in ("improv.com", "houseofblues.com") else ""   # one domain, many venues
        seen[rc.norm(e.get("venue"))][(p.scheme or "https", h, chain)] += 1
    out = {}
    for v in venues:
        if own_calendar(v):
            continue   # already reads its own site
        c = seen.get(rc.norm(v["name"]))
        if not c:
            continue
        (scheme, h, chain), n = c.most_common(1)[0]
        if n >= 2 and n >= 0.6 * sum(c.values()):
            out[v["name"]] = [f"https://{h}/" + (chain + "/" if chain else "")]
    return out


def fetch(f, url):
    """(text, final URL) with the same politeness as the refresh; final URL shows a redirect to another domain."""
    if not f.allowed(url):
        return None, url
    site = feeds._site(url)
    wait = feeds.PAUSE - (time.time() - f.last.get(site, 0))
    if wait > 0:
        time.sleep(wait)
    f.last[site] = time.time()
    req = urllib.request.Request(url, headers={"User-Agent": feeds.UA, "Accept": "text/html"})
    try:
        with urllib.request.urlopen(req, timeout=feeds.TIMEOUT) as r:
            if r.status != 200:
                return None, url
            return r.read(feeds.MAX_BYTES).decode(r.headers.get_content_charset() or "utf-8", "replace"), r.geturl()
    except (urllib.error.URLError, TimeoutError, ValueError, OSError) as e:
        f.log.append(f"{url}: {getattr(e, 'code', '') or type(e).__name__}")
        return None, url


def names_venue(page, name):
    """The page's title or site name carries one of the venue's distinctive words (or its whole name)."""
    bits = re.findall(r"<title[^>]*>(.*?)</title>", page, re.S | re.I)[:1]
    bits += re.findall(r"<meta[^>]+property=[\"']og:(?:site_name|title)[\"'][^>]+content=[\"']([^\"']+)", page, re.I)
    bits += re.findall(r"<meta[^>]+content=[\"']([^\"']+)[\"'][^>]+property=[\"']og:(?:site_name|title)[\"']", page, re.I)
    head = rc.norm(" ".join(feeds.clean(b) for b in bits))
    if not head:
        return False
    if rc.norm(re.sub(r"(?i)^the\s+", "", name)) in head:
        return True
    return any(w in head for w in words(name))


def score(page, url, today):
    n = len(feeds.parse_jsonld(page, url)) * 2 + len(feeds.parse_ticket_links(page, url, today))
    n += len(feeds.parse_event_items(page, url, today)) + (20 if feeds.AEG_FILE.search(page) else 0)
    n += 20 if "baskercdn.com" in page and "<event-calendar" in page else 0
    return n + (5 if "/wp-json/" in page or "tribe-events" in page else 0) + (3 if "squarespace" in page.lower() else 0)


def check_one(name, urls, f, today):
    for base in urls:
        page, final = fetch(f, base)
        if not page:
            continue
        if feeds._site(final) != feeds._site(base):
            f.log.append(f"{name}: {base} sends us to {feeds._site(final)}, skipped")
            continue
        if not names_venue(page, name):
            f.log.append(f"{name}: {base} doesn't name the venue, skipped")
            continue
        best, best_n = base, score(page, base, today)
        if urllib.parse.urlparse(base).path.strip("/") in ("",) or base.rstrip("/").endswith(tuple(f"/{c}" for c in ("anaheim", "sandiego", "irvine", "hollywood", "ontario"))):
            for p in CAL_PATHS[1:4]:
                u = base.rstrip("/") + "/" + p
                pg, fin = fetch(f, u)
                if pg and feeds._site(fin) == feeds._site(base):
                    n = score(pg, u, today)
                    if n > best_n:
                        best, best_n = u, n
        return {"site": best, "verified": today, "readable": best_n}
    return None


def check(sources, events, today, log):
    venues = sources["venues"]
    cands = dict(from_our_data(events, venues))
    for v in venues:
        for u in CANDIDATES.get(v["name"], []):
            cands.setdefault(v["name"], [])
            if u not in cands[v["name"]]:
                cands[v["name"]].append(u)
    by_site = defaultdict(list)
    for name, urls in cands.items():
        by_site[feeds._site(urls[0])].append((name, urls))

    def work(items):
        f, out = feeds.Fetcher(log), {}
        for name, urls in items:
            try:
                r = check_one(name, urls, f, today)
            except Exception as e:
                log.append(f"{name}: error {type(e).__name__}")
                r = None
            out[name] = r
        return out

    res = {}
    with ThreadPoolExecutor(8) as ex:
        for part in ex.map(work, by_site.values()):
            res.update(part)
    return res, cands


def apply(sources, found):
    n = 0
    for v in sources["venues"]:
        r = found.get(v["name"])
        if r and r.get("site") and v.get("site") != r["site"]:
            v["site"] = r["site"]
            n += 1
    return n


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--out", default="venue-sites.json")
    ap.add_argument("--apply")
    ap.add_argument("--sources", default="venue-sources.json")
    ap.add_argument("--events", default="events.json")
    a = ap.parse_args(argv)
    sources = json.load(open(a.sources, encoding="utf-8"))
    if a.check:
        events = json.load(open(a.events, encoding="utf-8"))["events"]
        log = []
        res, cands = check(sources, events, date.today().isoformat(), log)
        ok = {k: v for k, v in res.items() if v}
        json.dump({"found": ok, "dropped": sorted(k for k, v in res.items() if not v), "log": log},
                  open(a.out, "w", encoding="utf-8"), indent=1, ensure_ascii=False)
        print(f"{len(ok)} of {len(cands)} candidate venue sites checked out; {sum(1 for v in ok.values() if v['readable'])} list shows we can read.")
    if a.apply:
        found = json.load(open(a.apply, encoding="utf-8"))["found"]
        n = apply(sources, found)
        with open(a.sources, "w", encoding="utf-8") as fh:
            json.dump(sources, fh, indent=1, ensure_ascii=False)
        print(f"{n} venues now point at their own site.")


if __name__ == "__main__":
    main()
