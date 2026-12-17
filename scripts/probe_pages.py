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
