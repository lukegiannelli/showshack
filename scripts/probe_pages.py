"""Temporary: read a few public venue calendar pages (robots.txt respected) and print what the readers see."""
import os, re, sys, json
from datetime import date
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import feeds
URLS = [
    "https://www.hollywoodbowl.com/events/performances",
    "https://www.laphil.com/events/performances",
    "https://www.theroxy.com/shows",
    "https://www.fondatheatre.com/shows",
    "https://www.troubadour.com/events",
    "https://www.theelrey.com/events",
    "https://www.icehousecomedy.com/",
    "https://www.ocvibe.com/hondacenter/events",
]
LOG = []
f = feeds.Fetcher(log=LOG)
today = date.today().isoformat()
def ctx(h, pat, n=2, w=900):
    for m in list(re.finditer(pat, h))[:n]:
        print("   CTX[%s]:" % pat, re.sub(r"\s+", " ", h[max(0, m.start()-200): m.start()+w]))
for u in URLS:
    print("\n=====", u, "allowed" if f.allowed(u) else "ROBOTS DISALLOW")
    h = f.get(u, accept="text/html") or ""
    print("   chars", len(h), "title:", (re.search(r"<title[^>]*>(.*?)</title>", h, re.S) or [0, ""])[1].strip()[:80])
    if not h: continue
    for name, fn in [("jsonld", lambda: feeds.parse_jsonld(h, u)), ("ticket", lambda: feeds.parse_ticket_links(h, u, today)), ("links", lambda: feeds.parse_event_links(h, u, today))]:
        try:
            got = fn()
        except Exception as e:
            got = []; print("   ", name, "error", e)
        print("   ", name, len(got), [ (g.get("title"), g.get("start"), g.get("url")) for g in got[:3] ])
    if "laphil" in u or "hollywoodbowl" in u:
        apis = sorted(set(re.findall(r'["\'`](/?(?:api|_api|ajax|wp-json)[^"\'`\s]{0,120})', h)))[:40]
        print("   api-ish:", apis)
        print("   abs-urls:", sorted(set(re.findall(r'https?://[a-z0-9.-]+\.(?:laphil|hollywoodbowl)\.com/[^"\'\s<>]{0,80}', h)))[:40])
        ctx(h, r"performances", 3, 500)
        ctx(h, r"fetch\(|axios|\$http|endpoint", 3, 400)
    else:
        ctx(h, r'class="[^"]*eventItem', 1)
        ctx(h, r'data-event', 1)
        ctx(h, r'etix', 1)
        ctx(h, r'show-card|ShowCard|showItem|event-card', 1)
print("\n".join(LOG))
