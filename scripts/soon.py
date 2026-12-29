#!/usr/bin/env python3
"""events.json -> soon.json: the next 30 days, so a first visit sees shows without waiting for the whole year.
The app paints soon.json, then swaps in the full events.json a moment later (index.html, app.js), so nothing is missing for
long and a stale copy does no harm. Every job that saves events.json runs this in the same commit.

Usage: python3 scripts/soon.py"""
import datetime, json

DAYS = 30


def soon(data, today):
    last = (today + datetime.timedelta(days=DAYS)).isoformat()
    evs = [e for e in data["events"] if not e.get("start") or e.get("recurrence") or (
        (e.get("end") or e["start"])[:10] >= today.isoformat() and e["start"][:10] <= last)]
    return {**{k: data[k] for k in ("lastRun", "tmRun", "tmNote") if k in data}, "events": evs}


if __name__ == "__main__":
    data = json.load(open("events.json", encoding="utf-8"))
    # California's date, whatever clock the machine runs on (8 hours back is never a day ahead of it)
    out = soon(data, (datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(hours=8)).date())
    with open("soon.json", "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    print(f"soon.json: {len(out['events'])} of {len(data['events'])} shows")
