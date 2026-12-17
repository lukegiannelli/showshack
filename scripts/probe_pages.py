"""Temporary: save a few public venue calendar pages (robots.txt respected) so a reader can be written for them."""
import os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import feeds
URLS = [
    "https://www.hollywoodbowl.com/events/performances",
    "https://www.laphil.com/events/performances",
    "https://www.theroxy.com/",
    "https://www.theroxy.com/events",
    "https://www.fondatheatre.com/",
    "https://www.fondatheatre.com/events",
    "https://troubadour.com/",
    "https://largo-la.com/",
    "https://www.icehousecomedy.com/",
    "https://www.hondacenter.com/events/",
]
os.makedirs("probe", exist_ok=True)
LOG = []
f = feeds.Fetcher(log=LOG)
for i, u in enumerate(URLS):
    print("==", u, "allowed" if f.allowed(u) else "ROBOTS DISALLOW")
    try:
        t = f.get(u, accept="text/html")
    except Exception as e:
        t = None; print("   error", e)
    print("   ", len(t or ""), "chars")
    if t:
        open(f"probe/{i:02d}-{re.sub(r'[^a-z0-9]+','_',u.lower())[:60]}.html", "w").write(t)
print("\n".join(LOG))

# Print a short structure summary of each saved page (the artifact can't be downloaded here).
import collections, glob, json as _json
for fn in sorted(glob.glob("probe/*.html")):
    h = open(fn).read()
    print("\n#####", fn, len(h))
    print("title:", (re.search(r"<title[^>]*>(.*?)</title>", h, re.S) or [None, ""])[1].strip()[:120])
    lds = re.findall(r'<script[^>]+application/ld\+json[^>]*>(.*?)</script>', h, re.S)
    print("ld+json blocks:", len(lds))
    for b in lds[:3]:
        print("  LD:", re.sub(r"\s+", " ", b)[:600])
    for k in ["__NEXT_DATA__", "__NUXT__", "window.__INITIAL", "window.__PRELOADED", "dataLayer", "axs.com", "ticketmaster", "seetickets", "eventbrite", "tixr", "etix", "showclix", "ticketweb", "dice.fm", "wp-json", "tribe", "rhp", "etix.com", "data-event", "event-item", "eventItem", "performance"]:
        n = h.count(k)
        if n: print(f"  {k}: {n}")
    hrefs = re.findall(r'href="([^"#]+)"', h)
    pat = collections.Counter(re.sub(r"[0-9]+", "N", re.sub(r"^https?://[^/]+", "", x))[:50] for x in hrefs if re.search(r"event|show|perform|ticket|calendar", x, re.I))
    print("  event-ish href shapes:", pat.most_common(12))
    m = re.search(r'href="[^"]*(?:/events?/|/performances?/|/shows?/)[^"]{3,}"', h)
    if m:
        i = m.start(); print("  SAMPLE:", re.sub(r"\s+", " ", h[max(0, i-1200): i+1500]))
