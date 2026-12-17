"""Temporary: read a few public calendar data feeds (robots.txt respected) and print their structure."""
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
js = get("https://themes.baskercdn.com/files/8c84a02f-c614-46a9-a4ab-9fbfa4394f47/assets/bundle.js?v=8c84a02f-c614-46a9-a4ab-9fbfa4394f47&c=1bf15826ca8d571d976b4bdef9262b25a52acce79442612adc316d839f6c0abb")
for m in list(re.finditer(r'event-instances', js))[:4]:
    print("   EI:", sq(js[max(0, m.start()-1200): m.start()+800], 2000))
for u in ["https://www.laphil.com/api/event-instances.json", "https://www.hollywoodbowl.com/api/event-instances.json"]:
    j = get(u, "application/json")
    try:
        d = json.loads(j)
        print("   KEYS", list(d.keys())[:20] if isinstance(d, dict) else len(d))
        docs = d.get("docs") or d.get("results") or d.get("data") or (d if isinstance(d, list) else [])
        print("   N", len(docs), {k: d[k] for k in d if not isinstance(d[k], (list, dict))} if isinstance(d, dict) else "")
        for e in docs[:2]:
            print("   DOC:", json.dumps(e)[:3500])
    except Exception as e:
        print("   err", e, sq(j, 500))
t = get("https://tockify.com/api/feeds/ics/theicehouse", "text/calendar")
print("   ICS:", t[:1500])
if t: print("   parsed", len(feeds.parse_ics(t)), [ (x.get("title"), x.get("start"), x.get("time"), x.get("url")) for x in feeds.parse_ics(t)[:5]])
h = get("https://www.troubadour.com/events/events_ajax/12?category=0&venue=0&team=0&exclude=&per_page=12&came_from_page=event-list-page")
print("   AJAX:", sq(h, 1500))
print("\n".join(LOG))
