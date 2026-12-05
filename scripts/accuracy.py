#!/usr/bin/env python3
"""The 14-day accuracy target, measured. Read-only: never changes events.json.

Target (set Dec 5, 2026; see scripts/refresh-extra.md "14-day accuracy target"):
  * Every show in the next 14 days was seen on its official or ticket-seller page in the last 48 hours
    (updatedAt >= today - 2), and has a time, a real price (not resale, not missing) and a real link (not Google search).
  * Shows further out: re-checked at least weekly (updatedAt >= today - 7).
Recurring community listings (weekly jams etc.) count only for the time/link checks.

Usage: python3 scripts/accuracy.py [events.json] [--venues N]
Prints one summary line (paste it into the FINISH line), then the N venues with the most target misses in the next
14 days, worst first: that is the order the refresh should read venue calendars in."""
import json, sys
from collections import Counter
from datetime import date, timedelta

RESALE = {"gametime", "vividseats", "stubhub", "seatgeek", "tickpick", "ticketsmarter"}   # resale sellers' prices


def misses(e, today):
    """What's wrong with one show against the target. Empty list = on target."""
    out, start = [], e.get("start") or ""
    near = bool(start) and start <= (today + timedelta(days=14)).isoformat()
    fresh = (today - timedelta(days=2 if near else 7)).isoformat()
    if e.get("status") == "cancelled": return out
    if not e.get("recurrence") and (e.get("updatedAt") or "") < fresh: out.append("unchecked")
    if not e.get("time"): out.append("no time")
    if "google.com/search" in (e.get("url") or ""): out.append("google link")
    if not e.get("recurrence") and e.get("status") != "sold out":
        src = str(e.get("priceSrc") or "").lower().replace(".com", "").replace(".co", "")
        if e.get("priceFrom") is None and not e.get("priceNote"): out.append("no price")
        elif src in RESALE: out.append("resale price")
    return out


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    n = int(sys.argv[sys.argv.index("--venues") + 1]) if "--venues" in sys.argv else 15
    if "--venues" in sys.argv: args = [a for a in args if a != str(n)]
    evs = json.load(open(args[0] if args else "events.json")).get("events", [])
    today = date.today()
    t, end = today.isoformat(), (today + timedelta(days=14)).isoformat()
    near = [e for e in evs if t <= (e.get("start") or "") <= end or e.get("recurrence")]
    far = [e for e in evs if (e.get("start") or "") > end]
    why, venues = Counter(), Counter()
    ok = 0
    for e in near:
        m = misses(e, today)
        if not m: ok += 1
        for x in m: why[x] += 1
        if m and not e.get("recurrence"): venues[e.get("venue")] += 1
    far_ok = sum(1 for e in far if "unchecked" not in misses(e, today))
    pct = lambda a, b: f"{round(100 * a / b)}%" if b else "n/a"
    print(f"14-day target: {ok}/{len(near)} on target ({pct(ok, len(near))}) · "
          + ", ".join(f"{v} {k}" for k, v in why.most_common())
          + f" · further out: {far_ok}/{len(far)} checked this week ({pct(far_ok, len(far))})")
    if n:
        print("Worst venues, next 14 days (read these first):")
        for v, c in venues.most_common(n): print(f"  {c:3d}  {v}")


if __name__ == "__main__":
    main()
