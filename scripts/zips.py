#!/usr/bin/env python3
"""Builds zips.json: Southern California ZIP codes -> [lat, lon, city], so a bare ZIP like 92701 works in setup and
on You -> start point even when the online geocoder can't be reached (app.js geocode() reads it).
Source: the "zipcodes" package on PyPI (US Postal Service ZIPs with their center point). Only active ZIPs that have
a center point are kept, inside the box the Shack covers (San Diego to Santa Barbara, coast to the desert).
Run again only to refresh the list: pip install zipcodes && python3 scripts/zips.py"""
import json, zipcodes

S, N, W, E = 32.5, 35.5, -120.5, -114.4
out = {}
for z in zipcodes.filter_by(state="CA"):
    try: la, lo = float(z["lat"]), float(z["long"])
    except (TypeError, ValueError): continue
    if not z.get("active") or not (S <= la <= N and W <= lo <= E): continue
    out[z["zip_code"]] = [round(la, 4), round(lo, 4), z["city"]]
json.dump(dict(sorted(out.items())), open("zips.json", "w"), separators=(",", ":"))
print(len(out), "ZIPs written to zips.json")
