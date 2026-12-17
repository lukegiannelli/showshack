"""Temporary: print the shape of the LA Phil calendar feed (robots.txt respected)."""
import os, re, sys, json, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import feeds
LOG = []
f = feeds.Fetcher(log=LOG)
for u in ["https://www.laphil.com/api/event-instances.json?depth=1&limit=100", "https://www.hollywoodbowl.com/api/event-instances.json?depth=1&limit=100"]:
    print("\n=====", u, f.allowed(u))
    d = json.loads(f.get(u, accept="application/json") or "{}")
    docs = d.get("docs", [])
    print("  meta", {k: d.get(k) for k in ("totalDocs", "limit", "totalPages", "nextPage")})
    if not docs: continue
    x = docs[0]
    print("  DOC KEYS", sorted(x.keys()))
    print("  EVENT KEYS", sorted(x["event"].keys()))
    print("  CUSTOM KEYS", sorted((x["event"].get("attributes") or {}).get("custom", {}).keys()))
    print("  DOC CUSTOM", json.dumps((x.get("attributes") or {}))[:1500])
    for k in x:
        if k != "event" and not isinstance(x[k], (dict, list)):
            print("  doc.%s = %r" % (k, x[k]))
    for k in x["event"]:
        if not isinstance(x["event"][k], (dict, list)):
            print("  event.%s = %r" % (k, str(x["event"][k])[:200]))
    vc = collections.Counter(((e.get("venue") or e["event"].get("venue") or {}).get("title")) for e in docs)
    print("  VENUES", vc.most_common())
    print("  DATES", min(e.get("startDate", "") for e in docs), max(e.get("startDate", "") for e in docs))
    for e in docs[:6]:
        print("  ROW", e.get("startDate"), e.get("startDate_tz"), "|", e["event"].get("title"), "|", ((e.get("attributes") or {}).get("custom") or {}).get("prefix"), "|", (e["event"].get("attributes") or {}).get("custom", {}).get("price_from"), "|", e.get("url") or e["event"].get("url"), "|", (e.get("venue") or {}).get("title"), "|", e.get("status") or e.get("_status"))
print("\n".join(LOG))
