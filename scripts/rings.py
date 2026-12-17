#!/usr/bin/env python3
"""Core and outer ring (Luke's call, Dec 2026): keep the ~120 mile radius, but spend the checking where people go.

  core   Orange County + Long Beach (everything within ~35 miles of Santa Ana that people drive to on a weeknight).
         Every source, checked every day: venue feeds + Ticketmaster (code) and the daily Claude runs.
  outer  The rest of the 120 miles: LA, Inland Empire, San Diego, the desert, Ventura.
         Only solid sources add shows here: Ticketmaster and the venues' own feeds (code, daily).
         Claude re-checks what code can't confirm every few days (OUTER_DAYS), and adds no new shows from
         sweeps, Instagram or aggregators.

A plain 35-mile circle from Santa Ana would pull in downtown LA, Inglewood, Ontario and Riverside, so the core is
drawn by city, not by circle. To widen it later (La Mirada, Corona, Whittier...), add the city to CORE_CITIES.

  python3 scripts/rings.py [events.json]          counts per ring, and whether today is an outer-ring day
  from rings import ring, venue_rings, outer_day   used by scripts/accuracy.py
"""
import json, math, sys
from datetime import date

SANTA_ANA = (33.7455, -117.8677)
OUTER_DAYS = {0, 3}          # Monday and Thursday (date.weekday()): Claude re-checks outer-ring venues on these days
NEAR_MI = 15                 # no city on the listing: within this many miles of Santa Ana counts as core

OC = """Aliso Viejo, Anaheim, Brea, Buena Park, Costa Mesa, Cypress, Dana Point, Fountain Valley, Fullerton,
Garden Grove, Huntington Beach, Irvine, La Habra, La Palma, Laguna Beach, Laguna Hills, Laguna Niguel, Laguna Woods,
Lake Forest, Los Alamitos, Mission Viejo, Newport Beach, Orange, Placentia, Rancho Santa Margarita, San Clemente,
San Juan Capistrano, Santa Ana, Seal Beach, Stanton, Tustin, Villa Park, Westminster, Yorba Linda, Ladera Ranch,
Rossmoor, Trabuco Canyon, Coto de Caza, Silverado, Midway City, Sunset Beach, Corona del Mar, Balboa,
Capistrano Beach, Foothill Ranch, Las Flores, Modjeska, Newport Coast, Rancho Mission Viejo"""
CORE_CITIES = {c.strip().lower() for c in OC.replace("\n", " ").split(",")} | {"long beach", "signal hill"}


def miles(a, b):
    p1, p2 = math.radians(a[0]), math.radians(b[0])
    h = math.sin((p2 - p1) / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(math.radians(b[1] - a[1]) / 2) ** 2
    return 2 * 3958.8 * math.asin(math.sqrt(h))


def ring(e):
    """'core' or 'outer' for one show (or venue row: anything with city / lat / lon)."""
    city = str(e.get("city") or "").strip().lower()
    if city:
        return "core" if city in CORE_CITIES else "outer"
    lat, lon = e.get("lat"), e.get("lon")
    if lat is not None and lon is not None:
        return "core" if miles(SANTA_ANA, (lat, lon)) <= NEAR_MI else "outer"
    return "outer"


def venue_rings(events):
    """{venue name: ring}, by the venue's own listings (most common city wins)."""
    out = {}
    for e in events:
        v = e.get("venue")
        if v and v not in out and (e.get("city") or e.get("lat") is not None):
            out[v] = ring(e)
    return out


def outer_day(d=None):
    return (d or date.today()).weekday() in OUTER_DAYS


if __name__ == "__main__":
    evs = json.load(open(sys.argv[1] if len(sys.argv) > 1 else "events.json")).get("events", [])
    t = date.today().isoformat()
    up = [e for e in evs if (e.get("end") or e.get("start") or t) >= t]
    n = {"core": 0, "outer": 0}
    for e in up: n[ring(e)] += 1
    vr = venue_rings(up)
    print(f"Core (OC + Long Beach): {n['core']} upcoming shows at {sum(1 for r in vr.values() if r == 'core')} venues · "
          f"outer ring: {n['outer']} at {sum(1 for r in vr.values() if r == 'outer')} venues · "
          f"today is {'an outer-ring day' if outer_day() else 'core only'}")
