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
f = feeds.Fetcher(log=print)
for i, u in enumerate(URLS):
    print("==", u, "allowed" if f.allowed(u) else "ROBOTS DISALLOW")
    t = f.get(u, accept="text/html")
    print("   ", len(t or ""), "chars")
    if t:
        open(f"probe/{i:02d}-{re.sub(r'[^a-z0-9]+','_',u.lower())[:60]}.html", "w").write(t)
