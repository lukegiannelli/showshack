#!/usr/bin/env python3
"""The 14-day accuracy target, measured. Read-only: never changes events.json.

Target (set Dec 5, 2026; see scripts/refresh-extra.md "14-day accuracy target"):
  * Every show in the next 14 days was seen on its official or ticket-seller page in the last 48 hours
    (updatedAt >= today - 2), and has a time, a real price (not resale, not missing) and a real link (not Google search).
  * Shows further out: re-checked at least weekly (updatedAt >= today - 7).
Recurring community listings (weekly jams etc.) count only for the time/link checks.

Core and outer ring (Dec 2026, scripts/rings.py): the core (Orange County + Long Beach) keeps the 48-hour bar above.
The outer ring (the rest of the 120 miles) is checked every few days, so its bar is 4 days for the next 14 days and
14 days further out. A Ticketmaster match counts as seen (scripts/tm_prices.py sets updatedAt).

Usage: python3 scripts/accuracy.py [events.json] [--venues N] [--ring core|outer]
Prints one summary line (paste it into the FINISH line), one line per ring, then the N venues with the most target
misses in the next 14 days, worst first: that is the order the Claude runs should read venue calendars in.
The venue list is core venues only, plus outer-ring venues on outer-ring days (Mon and Thu); --ring picks one."""
import json, sys
from collections import Counter
from datetime import date, timedelta
import os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rings import ring, outer_day

RESALE = {"gametime", "vividseats", "stubhub", "seatgeek", "tickpick", "ticketsmarter"}   # resale sellers' prices


def misses(e, today):
    """What's wrong with one show against the target. Empty list = on target."""
    out, start = [], e.get("start") or ""
    near = bool(start) and start <= (today + timedelta(days=14)).isoformat()
    core = ring(e) == "core"
    fresh = (today - timedelta(days=(2 if core else 4) if near else (7 if core else 14))).isoformat()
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
    argv = sys.argv[1:]
    opt = lambda k, d=None: argv[argv.index(k) + 1] if k in argv else d
    n, only = int(opt("--venues", 15)), opt("--ring")
    vals = {opt("--venues"), opt("--ring")}
    args = [a for a in argv if not a.startswith("--") and a not in vals]
    evs = json.load(open(args[0] if args else "events.json")).get("events", [])
    today = date.today()
    t, end = today.isoformat(), (today + timedelta(days=14)).isoformat()
    near = [e for e in evs if t <= (e.get("start") or "") <= end or e.get("recurrence")]
    far = [e for e in evs if (e.get("start") or "") > end]
    pct = lambda a, b: f"{round(100 * a / b)}%" if b else "n/a"

    def tally(near, far):
        why, venues, ok = Counter(), Counter(), 0
        for e in near:
            m = misses(e, today)
            if not m: ok += 1
            for x in m: why[x] += 1
            if m and not e.get("recurrence"): venues[e.get("venue")] += 1
        far_ok = sum(1 for e in far if "unchecked" not in misses(e, today))
        return ok, why, venues, far_ok

    ok, why, venues, far_ok = tally(near, far)
    print(f"14-day target: {ok}/{len(near)} on target ({pct(ok, len(near))}) · "
          + ", ".join(f"{v} {k}" for k, v in why.most_common())
          + f" · further out: {far_ok}/{len(far)} checked on time ({pct(far_ok, len(far))})")
    per = {}
    for r, label, bar in (("core", "Core (OC + Long Beach, seen in 48h)", "this week"),
                          ("outer", "Outer ring (seen in 4 days)", "in 14 days")):
        rn, rf = [e for e in near if ring(e) == r], [e for e in far if ring(e) == r]
        per[r] = tally(rn, rf)
        o, w, _, fo = per[r]
        print(f"  {label}: {o}/{len(rn)} ({pct(o, len(rn))})"
              + (" · " + ", ".join(f"{v} {k}" for k, v in w.most_common()) if w else "")
              + f" · further out: {fo}/{len(rf)} checked {bar}")
    if n:
        rings = [only] if only else (["core", "outer"] if outer_day(today) else ["core"])
        worst = Counter()
        for r in rings: worst.update(per[r][2])
        print(f"Worst venues, next 14 days (read these first; {' + '.join(rings)}"
              + ("" if only or "outer" in rings else ", outer ring waits for Mon/Thu") + "):")
        for v, c in worst.most_common(n): print(f"  {c:3d}  {v}")


if __name__ == "__main__":
    main()
