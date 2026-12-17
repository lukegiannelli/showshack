"""Temporary: read a few public venue calendar pages and data files (robots.txt respected) and print their structure."""
import os, re, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import feeds
LOG = []
f = feeds.Fetcher(log=LOG)
def get(u, accept="*/*"):
    print("\n=====", u, "allowed" if f.allowed(u) else "ROBOTS DISALLOW")
    h = f.get(u, accept=accept) or ""
    print("   chars", len(h))
    return h
def sq(s, n): return re.sub(r"\s+", " ", s)[:n]
for site in ["https://www.theroxy.com/shows", "https://www.fondatheatre.com/shows"]:
    h = get(site)
    df = re.findall(r'data-file="([^"]+)"', h)
    print("   data-file:", df)
    for u in df[:1]:
        j = get(u, "application/json")
        try:
            d = json.loads(j)
            print("   TYPE", type(d).__name__, (list(d.keys())[:20] if isinstance(d, dict) else len(d)))
            ev = d if isinstance(d, list) else (d.get("events") or d.get("data") or [])
            print("   COUNT", len(ev))
            for e in ev[:2]:
                print("   EVENT:", json.dumps(e)[:3500])
        except Exception as e:
            print("   json error", e, sq(j, 300))
h = get("https://www.troubadour.com/events")
for m in list(re.finditer(r'loadMore', h))[:3]:
    print("   LM:", sq(h[max(0, m.start()-600): m.start()+600], 1200))
print("   data-file:", re.findall(r'data-file="([^"]+)"', h), "aegweb:", re.findall(r'https://aegwebprod[^"\']+json[^"\']*', h)[:5])
h = get("https://www.icehousecomedy.com/")
for m in list(re.finditer(r'tockify', h))[:6]:
    print("   TK:", sq(h[max(0, m.start()-300): m.start()+300], 600))
h = get("https://www.laphil.com/events/performances")
b = re.findall(r'src="(https://themes\.baskercdn\.com/[^"]+bundle\.js[^"]*)"', h)
if b:
    js = get(b[0].replace("&amp;", "&"))
    for pat in [r'/api/[A-Za-z0-9_/\-{}$.]+', r'performances[A-Za-z0-9_/\-?=&.]*', r'https?://[a-z0-9.-]+/[a-z0-9_/\-]*(?:api|graphql|search|events)[a-z0-9_/\-]*']:
        print("   PAT", pat, sorted(set(re.findall(pat, js)))[:40])
    for m in list(re.finditer(r'event-calendar|EventCalendar|eventCalendar', js))[:3]:
        print("   EC:", sq(js[max(0, m.start()-200): m.start()+1800], 2000))
print("\n".join(LOG))
