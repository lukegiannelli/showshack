#!/usr/bin/env python3
"""Last check before events.json goes live. A broken file would empty the site for everyone, so the jobs that save it
(refresh.yml, tm-prices.yml, geocode-pool.yml, add-show.yml) run this first and stop if it fails: the old list stays up.
Only catches damage (unreadable file, missing fields, half the shows gone). Odd but harmless data is quality.py's job.
Usage: python3 scripts/check_events.py events.json   (compares the show count with the last committed copy)"""
import json, re, subprocess, sys
from datetime import date

KEEP = 0.7   # fail when more than 30% of the shows vanish at once


def problems(data, before=None):
    evs = data.get("events") if isinstance(data, dict) else None
    if not isinstance(evs, list) or not evs:
        return ["no shows in the file"]
    out, ids = [], set()
    if before and len(evs) < before * KEEP:
        out.append(f"only {len(evs)} shows, there were {before}")
    for i, e in enumerate(evs):
        if not isinstance(e, dict):
            out.append(f"#{i}: not a show"); continue
        who = f"#{i} {e.get('id')}"
        for k in ("id", "title", "venue", "kind"):
            if not isinstance(e.get(k), str) or not e[k].strip():
                out.append(f"{who}: no {k}")
        if e.get("id") in ids:
            out.append(f"{who}: id used twice")
        ids.add(e.get("id"))
        if e.get("start") or not e.get("recurrence"):
            try:
                date.fromisoformat(e.get("start"))
            except (TypeError, ValueError):
                out.append(f"{who}: bad date {e.get('start')!r}")
        for k in ("lat", "lon", "priceFrom", "priceTo"):
            if e.get(k) is not None and (isinstance(e[k], bool) or not isinstance(e[k], (int, float))):
                out.append(f"{who}: {k} isn't a number")
        if e.get("time") is not None and not isinstance(e["time"], str):
            out.append(f"{who}: time isn't text")
        if e.get("url") and not re.match(r"https?://", str(e["url"])):
            out.append(f"{who}: link isn't a web address")
    return out


def main():
    path = sys.argv[1] if len(sys.argv) > 1 else "events.json"
    try:
        data = json.load(open(path, encoding="utf-8"))
    except (OSError, ValueError) as ex:
        print(f"STOP: can't read {path}: {ex}"); return 1
    old = subprocess.run(["git", "show", "HEAD:events.json"], capture_output=True)
    before = len(json.loads(old.stdout)["events"]) if old.returncode == 0 else None
    bad = problems(data, before)
    if bad:
        print(f"STOP: {path} has {len(bad)} problems, not saving it:\n  " + "\n  ".join(bad[:20])); return 1
    print(f"{path} OK: {len(data['events'])} shows"); return 0


if __name__ == "__main__":
    sys.exit(main())
