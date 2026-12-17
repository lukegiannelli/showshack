"""Temporary: read a few public venue calendar pages (robots.txt respected) and print their structure."""
import os, re, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import feeds
LOG = []
f = feeds.Fetcher(log=LOG)
def get(u):
    print("\n=====", u, "allowed" if f.allowed(u) else "ROBOTS DISALLOW")
    h = f.get(u, accept="*/*") or ""
    print("   chars", len(h))
    return h
def sq(s, n): return re.sub(r"\s+", " ", s)[:n]
h = get("https://www.troubadour.com/events")
blocks = re.split(r'<div class="eventItem', h)
print("   eventItems", len(blocks) - 1)
print("   BLOCK1:", sq(blocks[1], 2500) if len(blocks) > 1 else "")
print("   BLOCK5:", sq(blocks[5], 1500) if len(blocks) > 5 else "")
print("   pagination:", re.findall(r'(?:load-more|loadMore|page=\d|data-page|events/\?|ajax[^"\']{0,80})', h)[:10])
for u in ["https://www.theroxy.com/shows"]:
    h = get(u)
    m = re.search(r'<div[^>]+c-axs-events[^>]*>', h)
    print("   AXS DIV:", m.group(0)[:3000] if m else None)
    for m in re.finditer(r'<div[^>]+data-[a-z_]*venue[^>]*>', h):
        print("   VENUEDIV:", m.group(0)[:3000])
    print("   scripts:", re.findall(r'<script[^>]+src="([^"]+)"', h)[:30])
h = get("https://www.laphil.com/events/performances")
print("   scripts:", re.findall(r'<script[^>]+src="([^"]+)"', h)[:30])
for m in re.finditer(r'<(?:calendar|[a-z-]*calendar[a-z-]*)\b[^>]*>', h):
    print("   CAL TAG:", m.group(0)[:800])
for m in re.finditer(r'<script(?![^>]+src)[^>]*>(.*?)</script>', h, re.S):
    s = m.group(1)
    if re.search(r'perform|calendar|api|endpoint|tessitura', s, re.I):
        print("   INLINE:", sq(s, 1500))
print("   data-attrs:", sorted(set(re.findall(r'(data-[a-z-]+)="', h)))[:60])
h = get("https://www.icehousecomedy.com/")
print("   scripts:", [s for s in re.findall(r'<script[^>]+src="([^"]+)"', h) if "shopify" not in s][:30])
print("   iframes:", re.findall(r'<iframe[^>]+src="([^"]+)"', h)[:10])
print("   hrefs:", sorted(set(x for x in re.findall(r'href="([^"]+)"', h) if re.search(r'product|collection|show|ticket|etix|calendar', x)))[:40])
j = get("https://www.icehousecomedy.com/products.json?limit=5")
print("   PRODUCTS:", sq(j, 3000))
print("\n".join(LOG))
