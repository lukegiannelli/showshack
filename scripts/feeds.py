#!/usr/bin/env python3
"""Read a venue's own calendar as data instead of as a web page (used by scripts/ingest.py).

Three formats most venue sites already publish, tried in this order:
  1. The Events Calendar (WordPress) REST API: /wp-json/tribe/events/v1/events   (many clubs and theaters)
  2. iCal: a .ics link on the calendar page, or the WordPress "?ical=1" export
  3. schema.org Event JSON-LD in the calendar page (what Google reads for its event listings)
Then, for pages with none of those: Squarespace event JSON, ticket-seller links with a date beside them, and (last)
dated links to the venue's own show pages (Improv, Whisky a Go Go, Blue Note, Comedy Store, Groundlings).

Each gives the show's own page, start date and time, and often the price. Nothing here guesses: a field the feed
doesn't have stays empty.

Politeness: one request at a time per site, a pause between requests, robots.txt honored, a plain User-Agent that
names the project, and only the calendar URLs already listed in venue-sources.json.

The parsers (parse_tribe, parse_ics, parse_jsonld) take text and return show dicts, so tests run offline.
"""
import html, json, re, time, urllib.error, urllib.parse, urllib.request, urllib.robotparser
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

LA = ZoneInfo("America/Los_Angeles")
UA = "show-shack-calendar-reader/1.0 (+https://github.com/lukegiannelli/showshack)"
PAUSE = 1.0          # seconds between requests to one site
TIMEOUT = 20
MAX_BYTES = 3_000_000
# calendar URLs on these sites are someone else's listing of the venue, not the venue's own data
# kept for older callers; read_venue uses SELLER_PAGES / NEVER_READ below
NOT_A_VENUE_SITE = ("gametime.co", "vividseats.com", "stubhub.com", "seatgeek.com", "tickpick.com", "ticketmaster.com",
                    "livenation.com", "axs.com", "songkick.com", "bandsintown.com", "google.com", "instagram.com",
                    "facebook.com", "eventbrite.com", "dice.fm", "comedy.tickets", "yelp.com", "allevents.in",
                    "do206.com", "dola.com", "19hz.info", "visitcalifornia.com", "x.com", "twitter.com", "linktr.ee")
EVENT_TYPES = {"event", "musicevent", "theaterevent", "comedyevent", "danceevent", "festival", "socialevent",
               "screeningevent", "literaryevent", "exhibitionevent", "childrensevent", "educationevent"}
TYPE_KIND = {"musicevent": "concert", "theaterevent": "theater", "comedyevent": "comedy", "danceevent": "dance",
             "festival": "festival"}


# ---------------------------------------------------------------- helpers
def clean(s):
    s = html.unescape(re.sub(r"<[^>]+>", " ", str(s or "")))
    return re.sub(r"\s+", " ", s).strip()


def clock_of(dt):
    return f"{(dt.hour % 12) or 12}:{dt.minute:02d} {'AM' if dt.hour < 12 else 'PM'}"


def local(dt):
    """aware -> LA time; naive -> taken as LA time already (venue sites publish local times)"""
    return dt.astimezone(LA) if dt.tzinfo else dt.replace(tzinfo=LA)


def parse_when(s):
    """ISO date or datetime -> (YYYY-MM-DD, 'H:MM PM' or None). A date with no time, or midnight, has no time."""
    s = str(s or "").strip()
    if not s:
        return None, None
    m = re.match(r"^(\d{4}-\d{2}-\d{2})$", s)
    if m:
        return m.group(1), None
    try:
        dt = datetime.fromisoformat(s.replace("Z", "+00:00").replace(" ", "T", 1))
    except ValueError:
        m = re.match(r"^(\d{4}-\d{2}-\d{2})", s)
        return (m.group(1), None) if m else (None, None)
    dt = local(dt)
    t = None if (dt.hour, dt.minute) == (0, 0) else clock_of(dt)
    return dt.date().isoformat(), t


def money(x):
    if x is None:
        return None
    if isinstance(x, (int, float)):
        return float(x) if x >= 0 else None
    m = re.search(r"\d+(?:\.\d+)?", str(x).replace(",", ""))
    return float(m.group(0)) if m else None


def price_range(cost_text):
    """'$25 - $40' -> (25, 40); 'Free' -> (0, 0); 'Sold out' / '' -> (None, None)"""
    t = str(cost_text or "")
    if re.search(r"\bfree\b", t, re.I) and not re.search(r"\d", t):
        return 0.0, 0.0
    nums = [float(n) for n in re.findall(r"\d+(?:\.\d+)?", t.replace(",", ""))]
    nums = [n for n in nums if 0 < n < 5000]
    return (min(nums), max(nums)) if nums else (None, None)


def show(title, start, time_, url, lo=None, hi=None, kind=None, genres=(), status=None, via=""):
    return {"title": clean(title), "start": start, "time": time_, "url": url or None,
            "priceFrom": lo, "priceTo": hi if hi is not None and lo is not None and hi > lo else None,
            "kind": kind, "genres": list(genres), "status": status, "via": via}


# ---------------------------------------------------------------- 1. The Events Calendar REST
def parse_tribe(text):
    j = json.loads(text)
    out = []
    for e in j.get("events") or []:
        d, t = parse_when(e.get("start_date"))
        if e.get("all_day"):
            t = None
        if not d or not e.get("title"):
            continue
        lo, hi = price_range(e.get("cost") or "")
        cv = (e.get("cost_details") or {}).get("values") or []
        nums = [money(v) for v in cv if money(v) is not None]
        if nums and lo is None:
            lo, hi = min(nums), max(nums)
        cats = [c.get("name") for c in (e.get("categories") or []) if isinstance(c, dict)]
        url = e.get("website") or e.get("url")
        out.append(show(e["title"], d, t, url, lo, hi, genres=cats, via="tribe"))
    return out, j.get("next_rest_url")


# ---------------------------------------------------------------- 2. iCal
def _unfold(text):
    return re.sub(r"\r?\n[ \t]", "", text)


def _ics_dt(val, params):
    val = val.strip()
    if re.fullmatch(r"\d{8}", val) or "VALUE=DATE" in params.upper() and len(val) == 8:
        return f"{val[:4]}-{val[4:6]}-{val[6:8]}", None
    m = re.fullmatch(r"(\d{8})T(\d{4})(\d{2})?(Z)?", val)
    if not m:
        return None, None
    dt = datetime.strptime(m.group(1) + m.group(2), "%Y%m%d%H%M")
    if m.group(4):
        dt = dt.replace(tzinfo=timezone.utc)
    else:
        tz = re.search(r"TZID=([^;:]+)", params)
        if tz:
            try:
                dt = dt.replace(tzinfo=ZoneInfo(tz.group(1).strip('"')))
            except Exception:
                pass
    dt = local(dt)
    return dt.date().isoformat(), (None if (dt.hour, dt.minute) == (0, 0) else clock_of(dt))


def _ics_text(v):
    return v.replace("\\n", " ").replace("\\,", ",").replace("\\;", ";").replace("\\\\", "\\")


def parse_ics(text):
    out = []
    for block in re.findall(r"BEGIN:VEVENT(.*?)END:VEVENT", _unfold(text), re.S):
        f = {}
        for line in block.strip().splitlines():
            if ":" not in line:
                continue
            k, v = line.split(":", 1)
            name, _, params = k.partition(";")
            f.setdefault(name.upper(), (params, v))
        if "DTSTART" not in f or "SUMMARY" not in f:
            continue
        if f.get("STATUS", ("", ""))[1].strip().upper() == "CANCELLED":
            status = "cancelled"
        else:
            status = None
        d, t = _ics_dt(f["DTSTART"][1], f["DTSTART"][0])
        if not d:
            continue
        url = f.get("URL", ("", ""))[1].strip() or None
        cats = [c.strip() for c in _ics_text(f.get("CATEGORIES", ("", ""))[1]).split(",") if c.strip()]
        out.append(show(_ics_text(f["SUMMARY"][1]), d, t, url, genres=cats, status=status, via="ical"))
    return out


# ---------------------------------------------------------------- 3. JSON-LD
def _walk(node):
    if isinstance(node, list):
        for x in node:
            yield from _walk(x)
    elif isinstance(node, dict):
        yield node
        for k in ("@graph", "itemListElement", "item", "subEvent", "event", "events"):
            if k in node:
                yield from _walk(node[k])


def _types(n):
    t = n.get("@type")
    return {str(x).lower() for x in (t if isinstance(t, list) else [t]) if x}


def parse_jsonld(page, base_url=""):
    out, seen = [], set()
    for raw in re.findall(r"<script[^>]*type=[\"']application/ld\+json[\"'][^>]*>(.*?)</script>", page, re.S | re.I):
        try:
            data = json.loads(raw.strip())
        except ValueError:
            try:
                data = json.loads(html.unescape(raw.strip()))
            except ValueError:
                continue
        for n in _walk(data):
            ty = _types(n)
            if not ty & EVENT_TYPES or not n.get("name") or not n.get("startDate"):
                continue
            d, t = parse_when(n["startDate"])
            if not d:
                continue
            url = n.get("url") or ""
            if isinstance(url, list):
                url = url[0] if url else ""
            offers = n.get("offers") or []
            offers = offers if isinstance(offers, list) else [offers]
            prices = []
            for o in offers:
                if not isinstance(o, dict):
                    continue
                if str(o.get("priceCurrency") or "USD").upper() != "USD":
                    continue
                for k in ("price", "lowPrice", "highPrice"):
                    p = money(o.get(k))
                    if p is not None:
                        prices.append(p)
                if not url and o.get("url"):
                    url = o["url"]
            prices = [p for p in prices if p < 5000]
            lo, hi = (min(prices), max(prices)) if prices else (None, None)
            st = str(n.get("eventStatus") or "").lower()
            status = "cancelled" if "cancel" in st else "postponed" if "postpone" in st or "reschedul" in st else None
            if any("soldout" in str((o or {}).get("availability") or "").lower() for o in offers if isinstance(o, dict)):
                status = status or "sold out"
            kind = next((TYPE_KIND[x] for x in ty if x in TYPE_KIND), None)
            g = n.get("genre") or []
            url = urllib.parse.urljoin(base_url, url) if url else None
            key = (d, clean(n["name"]).lower(), t)
            if key in seen:
                continue
            seen.add(key)
            out.append(show(n["name"], d, t, url, lo, hi, kind=kind, genres=g if isinstance(g, list) else [g],
                            status=status, via="jsonld"))
    return out


def ics_links(page, base_url):
    """.ics / webcal / '?ical=1' links on a calendar page, same site only"""
    out = []
    for href in re.findall(r"href=[\"']([^\"']+)[\"']", page, re.I):
        h = html.unescape(href)
        if re.search(r"\.ics(?:$|\?)|[?&]ical=1|^webcal:", h, re.I):
            u = urllib.parse.urljoin(base_url, h.replace("webcal://", "https://"))
            if _site(u) == _site(base_url):
                out.append(u)
    return list(dict.fromkeys(out))[:2]


def _site(u):
    h = (urllib.parse.urlparse(u).hostname or "").lower()
    return h[4:] if h.startswith("www.") else h


# ---------------------------------------------------------------- fetching
class Fetcher:
    """One site at a time, robots.txt honored, PAUSE seconds between requests to the same site."""

    def __init__(self, log=None):
        self.robots, self.last, self.log = {}, {}, log if log is not None else []

    def allowed(self, url):
        p = urllib.parse.urlparse(url)
        root = f"{p.scheme}://{p.netloc}"
        if root not in self.robots:
            rp = urllib.robotparser.RobotFileParser()
            try:
                txt = self._raw(root + "/robots.txt", quiet=True)
                rp.parse((txt or "").splitlines())
            except Exception:
                rp.parse([])
            self.robots[root] = rp
        return self.robots[root].can_fetch(UA, url)

    def _raw(self, url, quiet=False, accept="*/*"):
        site = _site(url)
        wait = PAUSE - (time.time() - self.last.get(site, 0))
        if wait > 0:
            time.sleep(wait)
        self.last[site] = time.time()
        req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": accept})
        try:
            with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
                if r.status != 200:
                    return None
                return r.read(MAX_BYTES).decode(r.headers.get_content_charset() or "utf-8", "replace")
        except (urllib.error.URLError, TimeoutError, ValueError, OSError) as e:
            if not quiet:
                self.log.append(f"{url}: {getattr(e, 'code', '') or type(e).__name__}")
            return None

    def get(self, url, accept="*/*"):
        if not self.allowed(url):
            self.log.append(f"{url}: robots.txt says no")
            return None
        return self._raw(url, accept=accept)


# ---------------------------------------------------------------- 4. Squarespace event collections
def parse_squarespace(text, base_url=""):
    """A Squarespace events page with ?format=json: {"upcoming": [{title, startDate (ms), fullUrl}, ...]}"""
    j = json.loads(text)
    out = []
    for it in (j.get("upcoming") or j.get("items") or []):
        ms = it.get("startDate")
        if not isinstance(ms, (int, float)) or not it.get("title"):
            continue
        dt = datetime.fromtimestamp(ms / 1000, tz=timezone.utc).astimezone(LA)
        t = None if (dt.hour, dt.minute) == (0, 0) else clock_of(dt)
        url = urllib.parse.urljoin(base_url, it.get("fullUrl") or "") or None
        out.append(show(it["title"], dt.date().isoformat(), t, url, via="squarespace"))
    return out


# ---------------------------------------------------------------- 5. ticket links on a venue's own calendar page
# Many venue sites list each show with a "Buy tickets" link straight to the seller's event page. We take a link only when
# its block of the page also names a date; ingest then uses it only when the date AND the act match a show we list.
SELLER_EVENT = re.compile(
    r"https?://(?:www\.)?(?:ticketweb\.com/event/|ticketmaster\.com/[^\s\"'<>]*event/|axs\.com/(?:[a-z]{2}/)?events/\d|"
    r"etix\.com/ticket/p/|[a-z0-9-]*\.?seetickets\.us/event/|tixr\.com/groups/[^/\s\"']+/events/|dice\.fm/event/|"
    r"eventbrite\.com/e/|showclix\.com/event/|prekindle\.com/event/|ticketsauce\.com/|holdmyticket\.com/event/|"
    r"venuepilot\.co/events/|tickets\.songkick\.com/events/|universe\.com/events/)[^\s\"'<>]*", re.I)
MONTHS = {m: i for i, m in enumerate(["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"], 1)}
DATE_TXT = re.compile(r"\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(20\d\d))?\b"
                      r"|(?<![$\d.])\b(\d{1,2})/(\d{1,2})(?:/(20\d\d|\d\d))?\b", re.I)
GENERIC_LINK = re.compile(r"^(buy|get|purchase)?\s*(tickets?|tix|rsvp|more info|info|details|buy now|sold out|on sale.*|learn more)$", re.I)


def _guess_date(txt, today):
    """the LAST date written in the text (the one closest to the link), with the year from the text or the next one"""
    hits = list(DATE_TXT.finditer(txt))
    if not hits:
        return None
    named = [h for h in hits if h.group(1)]   # "Feb 9" beats "2/9", which can also be a price ("$10/12")
    m = (named or hits)[-1]
    try:
        if m.group(1):
            mo, d, y = MONTHS[m.group(1).lower()[:3]], int(m.group(2)), m.group(3)
        else:
            mo, d, y = int(m.group(4)), int(m.group(5)), m.group(6)
            if y and len(y) == 2:
                y = "20" + y
        t0 = datetime.fromisoformat(today).date()
        if y:
            return datetime(int(y), mo, d).date().isoformat()
        for yy in (t0.year, t0.year + 1):
            c = datetime(yy, mo, d).date()
            if (c - t0).days >= -1:
                return c.isoformat()
    except (ValueError, KeyError):
        return None
    return None


def parse_ticket_links(page, base_url, today):
    """(title, date, seller event URL) for each seller link whose block names a date. Title comes from the link text,
    else the nearest heading before the link. A link that appears with two different dates is dropped (unsure)."""
    out, seen = [], {}
    for m in re.finditer(r"<a\b[^>]*href=[\"']([^\"']+)[\"'][^>]*>(.*?)</a>", page, re.S | re.I):
        href = html.unescape(m.group(1))
        if not SELLER_EVENT.match(href):
            continue
        before = page[max(0, m.start() - 2500):m.start()]
        blocks = re.split(r"(?i)<(?:article|li|tr)\b", before)   # stay inside this show's card when the page has cards
        block = clean(blocks[-1] if len(blocks) > 1 else before[-900:])
        d = _guess_date(block, today)
        if not d:
            continue
        title = clean(m.group(2))
        if not title or GENERIC_LINK.match(title) or len(title) < 3:
            hs = re.findall(r"<h[1-6][^>]*>(.*?)</h[1-6]>", blocks[-1] if len(blocks) > 1 else before[-900:], re.S | re.I)
            title = clean(hs[-1]) if hs else ""
        if not title:
            continue
        url = href.split("#")[0]
        if url in seen and seen[url] != d:
            seen[url] = None
            continue
        seen[url] = d
        out.append(show(title, d, None, url, via="ticket links"))
    return [s for s in out if seen.get(s["url"])]


# ---------------------------------------------------------------- 6. dated links to the venue's own show pages
# Venue sites built on WordPress themes (Improv, Whisky a Go Go, Blue Note), and custom sites (Comedy Store, Groundlings)
# list each show as a link to the venue's own show page, with the date either inside the link ("Dec 16 Wed Bo Johnson
# 8:00pm Buy Now"), in a separate link to the same page ("Dec 22" then "Christmas with Niia"), or in the line right after
# the title link ("Wed December 16, 2026 6:00 PM"). We group links by page, take the title from the link that isn't a
# date or a button, and the date(s) from the link text or the text that follows. A page with no date gets nothing:
# "Fridays & Saturdays" and "Opens Dec 4th" style runs aren't guessed into nights.
SHOW_PATH = re.compile(r"/(?:tm-event|event|events|show|shows|comic|comics|performance|performances|production|productions)"
                       r"/[^/?#\s]{2,}", re.I)
_MON = r"(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?"
_WKD = r"(?:(?:mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)(?:day|sday|nesday|rsday|urday)?\.?,?\s+)?"
_DATE = (_WKD + r"\b" + _MON + r"\s+(\d{1,2})(?:st|nd|rd|th)?\b"
         r"(?:\s*[-\u2013]\s*(?:" + _MON + r"\s+)?(\d{1,2})(?:st|nd|rd|th)?\b)?(?:,?\s+(20\d\d))?")
DATE_LEAD = re.compile(r"^\s*" + _DATE, re.I)
DATE_ANY = re.compile(r"\b" + _DATE, re.I)
CLOCK = re.compile(r"\b(\d{1,2})(?::(\d\d))?\s*([ap])\.?\s?m\b", re.I)
BUTTONS = re.compile(r"\b(buy now|buy tickets?|get tickets?|find tickets?|tickets?|more info|info|details|sold out|"
                     r"low ticket warning|on sale now)\b", re.I)
DAYS = re.compile(r"^\s*(?:(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?(?:\s*[-\u2013]\s*(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?)?\s*)", re.I)


def _nights(m, today, max_days=7):
    """a DATE_LEAD/DATE_ANY match -> ISO dates (a range like 'Dec 18-20' gives each night, at most a week)"""
    t0 = datetime.fromisoformat(today).date()
    mo, d = MONTHS[m.group(1).lower()[:3]], int(m.group(2))
    mo2 = MONTHS[m.group(3).lower()[:3]] if m.group(3) else mo
    d2 = int(m.group(4)) if m.group(4) else None
    y = int(m.group(5)) if m.group(5) else None
    try:
        if y:
            first = datetime(y, mo, d).date()
        else:
            first = None
            for yy in (t0.year, t0.year + 1):
                c = datetime(yy, mo, d).date()
                if (c - t0).days >= -1:
                    first = c
                    break
            if first is None:
                return []
        if d2 is None:
            return [first.isoformat()]
        last = datetime(first.year + (1 if mo2 < mo else 0), mo2, d2).date()
    except ValueError:
        return []
    n = (last - first).days
    if n < 0 or n > max_days:
        return [first.isoformat()]
    return [(first + timedelta(days=i)).isoformat() for i in range(n + 1)]


def _clock(txt):
    m = CLOCK.search(txt or "")
    if not m:
        return None
    h, mi = int(m.group(1)), int(m.group(2) or 0)
    if not 1 <= h <= 12 or mi > 59:
        return None
    return f"{h}:{mi:02d} {m.group(3).upper()}M"


def _title_from(txt):
    """link text minus its date, weekdays, times, '3 shows' and buttons"""
    t = DATE_LEAD.sub("", txt, count=1)
    t = DAYS.sub("", t)
    t = CLOCK.sub(" ", t)
    t = re.sub(r"\b\d+\s+shows?\b|\b(?:pst|pdt|doors:?)\b|\(\s*\)", " ", t, flags=re.I)
    t = BUTTONS.sub(" ", t)
    t = re.sub(r"\s+", " ", t).strip(" -|\u2013\u00b7,")
    return t if len(t) >= 3 and re.search(r"[a-z]", t, re.I) else ""


def parse_event_links(page, base_url, today):
    base = urllib.parse.urlparse(base_url)
    seg = (base.path.strip("/").split("/") + [""])[0].lower()
    scope = seg if seg and seg not in ("calendar", "events", "event", "shows", "show", "schedule", "lineup", "tm-event") else ""
    pages = {}   # url -> {"titles": [], "nights": {date: time}}
    for m in re.finditer(r"<a\b[^>]*href=[\"']([^\"'#]+)[\"'][^>]*>(.*?)</a>", page, re.S | re.I):
        url = urllib.parse.urljoin(base_url, html.unescape(m.group(1)).strip())
        p = urllib.parse.urlparse(url)
        if _site(url) != _site(base_url) or not SHOW_PATH.search(p.path):
            continue
        if scope and (p.path.strip("/").split("/") + [""])[0].lower() != scope:
            continue
        url = f"{p.scheme}://{p.netloc}{p.path}" + (f"?{p.query}" if p.query else "")
        txt = clean(m.group(2))
        rec = pages.setdefault(url, {"titles": [], "nights": {}})
        lead = DATE_LEAD.match(txt)
        if lead:
            for d in _nights(lead, today):
                rec["nights"].setdefault(d, _clock(txt[lead.end():lead.end() + 60]))
            t = _title_from(txt)
            if t:
                rec["titles"].append(t)
            continue
        t = _title_from(txt)
        if not t or len(t) > 160:
            continue
        rec["titles"].append(t)
        # the date line right after a title link (Whisky, Comedy Store, Groundlings)
        after = page[m.end():m.end() + 2500]
        # stop at the next show's link (another show page), so one show's date never lands on the next
        for k in re.finditer(r"<a\b[^>]*href=[\"']([^\"'#]+)[\"']", after, re.I):
            u2 = urllib.parse.urljoin(base_url, html.unescape(k.group(1)))
            p2 = urllib.parse.urlparse(u2)
            if _site(u2) == _site(base_url) and SHOW_PATH.search(p2.path) and p2.path.rstrip("/") != p.path.rstrip("/"):
                after = after[:k.start()]
                break
        tail = clean(after)[:300]
        dm = DATE_ANY.search(tail)
        if dm:
            for d in _nights(dm, today):
                rec["nights"].setdefault(d, _clock(tail[dm.end():dm.end() + 60]))
    out = []
    for url, rec in pages.items():
        if not rec["titles"] or not rec["nights"]:
            continue
        title = max(set(rec["titles"]), key=lambda x: (rec["titles"].count(x), len(x)))
        for d, t in sorted(rec["nights"].items()):
            out.append(show(title, d, t, url, via="show links"))
    return out


SELLER_PAGES = ("livenation.com", "dice.fm", "eventbrite.com", "axs.com", "ticketmaster.com", "songkick.com",
                "seetickets.us", "tixr.com", "etix.com", "ticketweb.com", "comedy.tickets")
NEVER_READ = ("google.com", "instagram.com", "facebook.com", "yelp.com", "x.com", "twitter.com", "linktr.ee",
              "gametime.co", "vividseats.com", "stubhub.com", "tickpick.com", "seatgeek.com", "bandsintown.com")


# ---------------------------------------------------------------- venue-group feeds behind their own calendar pages
# AEG / Goldenvoice sites (The Roxy, The Fonda...) draw their calendar from a JSON file named on the page itself.
AEG_FILE = re.compile(r'data-file="(https://aegwebprod\.blob\.core\.windows\.net/json/events/\d+/events\.json)"')
# Sports games aren't shows; arenas (Honda Center) list them beside concerts.
TEAMS = re.compile(r"\b(Anaheim Ducks|Ducks|L\.?A\.? Kings|Los Angeles Kings|Clippers|Lakers|L\.?A\.? Sparks|San Diego Gulls|"
                   r"Ontario Reign|L\.?A\.? Galaxy|LAFC|San Diego Wave|San Diego FC|Angels|Dodgers|Padres)\b")
GAME = re.compile(r"\b(v|vs)\b\.?\s", re.I)


def is_game(title):
    return bool(TEAMS.search(title or "") and GAME.search(title or ""))


def same_venue(a, b):
    """'The Roxy' ~ 'The Roxy Theatre', 'Fonda Theatre' ~ 'The Fonda Theatre'; 'Hollywood Bowl' !~ 'Walt Disney Concert Hall'"""
    drop = {"the", "theatre", "theater", "los", "angeles", "la"}
    ka = {w for w in re.findall(r"[a-z0-9]+", clean(a).lower()) if w not in drop}
    kb = {w for w in re.findall(r"[a-z0-9]+", clean(b).lower()) if w not in drop}
    return bool(ka and kb and (ka <= kb or kb <= ka))


def parse_aeg(text, venue=None):
    """AEG events.json -> shows. When the file covers more than one room, only the named venue's shows are kept."""
    j = json.loads(text)
    evs = [e for e in (j.get("events") or []) if isinstance(e, dict)]
    rooms = {clean((e.get("venue") or {}).get("title")) for e in evs}
    out = []
    for e in evs:
        if e.get("active") is False or e.get("private"):
            continue
        if venue and len(rooms) > 1 and not same_venue((e.get("venue") or {}).get("title"), venue):
            continue
        t = e.get("title") or {}
        name = t.get("eventTitleText") or t.get("headlinersText")
        d, tm = parse_when(e.get("eventDateTimeISO") or e.get("eventDateTime"))
        if not d or not name:
            continue
        tk = e.get("ticketing") or {}
        lo, hi = money(e.get("ticketPriceLow")) or None, money(e.get("ticketPriceHigh")) or None   # "$0" = not listed
        st = str(tk.get("status") or "").lower()
        status = ("sold out" if "sold out" in st else "cancelled" if "cancel" in st
                  else "postponed" if "postpon" in st or "reschedul" in st else None)
        out.append(show(name, d, tm, tk.get("eventUrl") or tk.get("url"), lo, hi, status=status, via="aeg"))
    return out


# LA Phil sites (Walt Disney Concert Hall, Hollywood Bowl) draw their calendar from the site's own event-instances API.
def parse_basker(text, base_url, venue=None):
    """One page of /api/event-instances.json -> (shows, next page number). Keeps the named venue's shows only."""
    j = json.loads(text)
    out = []
    for x in j.get("docs") or []:
        ev = x.get("event") or {}
        v = ev.get("venue")
        room = v.get("title") if isinstance(v, dict) else None
        if venue and not (room and same_venue(room, venue)):
            continue
        c = (x.get("attributes") or {}).get("custom") or {}
        if str(c.get("hide_from_calendar")).lower() in ("true", "yes", "1") or x.get("_status") not in (None, "published"):
            continue
        loc = str(x.get("startDateLocalAsUTC") or "")[:19]   # the local clock time, written as if it were UTC
        d, tm = parse_when(loc) if loc else parse_when(x.get("startDate"))
        if str(x.get("hideStartTime")).lower() == "true":
            tm = None
        name = x.get("displayTitle") or ev.get("title")
        if not d or not name:
            continue
        lo = money(c.get("price_from")) or money(((ev.get("attributes") or {}).get("custom") or {}).get("price_from")) or None
        url = urllib.parse.urljoin(base_url, x.get("url") or ev.get("url") or "") or None
        out.append(show(name, d, tm, url, lo, None, via="laphil"))
    return out, j.get("nextPage")


def read_basker(root, fetch, venue, max_pages=8):
    shows, page = [], 1
    while page and max_pages:
        txt = fetch.get(f"{root}/api/event-instances.json?depth=2&limit=50&page={page}", accept="application/json")
        if not txt or not txt.lstrip().startswith("{"):
            break
        try:
            got, nxt = parse_basker(txt, root + "/", venue)
        except ValueError:
            break
        shows += got
        page = nxt if isinstance(nxt, int) and nxt > page else None
        max_pages -= 1
    return shows


# Troubadour-style list pages: one <div class="eventItem"> per show with a date line, a title link and a ticket button.
def parse_event_items(page, base_url, today):
    out = []
    for blk in re.split(r'<div class="eventItem\b', page)[1:]:
        dm = re.search(r'<div class="date">(.*?)</div>', blk, re.S)
        tm = re.search(r'<h3 class="title[^"]*">\s*<a href="([^"]+)"[^>]*>(.*?)</a>', blk, re.S)
        if not dm or not tm:
            continue
        title = clean(tm.group(2))
        d = _guess_date(clean(dm.group(1)), today)
        if not d or not title or re.search(r"\bclosed\b", title, re.I):
            continue
        tk = re.search(r'<a href="([^"]+)"[^>]*class="tickets[^"]*"[^>]*>(.*?)</a>', blk, re.S)
        url = urllib.parse.urljoin(base_url, html.unescape(tk.group(1) if tk else tm.group(1)))
        status = "sold out" if tk and re.search(r"sold\s*out", clean(tk.group(2)), re.I) else None
        out.append(show(title, d, None, url, status=status, via="list"))
    return out


def _on(site, domains):
    return any(site == d or site.endswith("." + d) for d in domains)


def read_page(url, fetch, today, own_site, name=None):
    """One calendar page -> (shows, method). Own sites get every reader; a seller's venue page gets JSON-LD only."""
    page = fetch.get(url, accept="text/html")
    if not page:
        return [], "unreachable"
    if own_site and name and "baskercdn.com" in page and "<event-calendar" in page:
        p = urllib.parse.urlparse(url)
        got = read_basker(f"{p.scheme}://{p.netloc}", fetch, name)
        if got:
            return got, "laphil"
    m = AEG_FILE.search(page) if own_site else None
    if m:
        txt = fetch.get(m.group(1), accept="application/json")
        try:
            got = parse_aeg(txt, name) if txt and txt.lstrip().startswith("{") else []
        except ValueError:
            got = []
        if got:
            return got, "aeg"
    if own_site:
        for ics in ics_links(page, url):
            txt = fetch.get(ics, accept="text/calendar")
            if txt and "BEGIN:VCALENDAR" in txt:
                got = parse_ics(txt)
                if got:
                    return got, "ical"
    got = parse_jsonld(page, url)
    if got and not own_site:
        for x in got:
            x["via"] = "seller page"
    if got:
        return got, "jsonld" if own_site else "seller page"
    if not own_site:
        return [], "no feed found"
    if "squarespace" in page.lower():
        j = fetch.get(url + ("&" if "?" in url else "?") + "format=json", accept="application/json")
        if j and j.lstrip().startswith("{"):
            try:
                got = parse_squarespace(j, url)
            except ValueError:
                got = []
            if got:
                return got, "squarespace"
    got = parse_event_items(page, url, today)
    if got:
        return got, "event list"
    got = parse_ticket_links(page, url, today)
    if got:
        return got, "ticket links"
    got = parse_event_links(page, url, today)
    if got:
        return got, "show links"
    return [], "no feed found"


def read_tribe(root, fetch, today, max_pages=6):
    url = f"{root}/wp-json/tribe/events/v1/events?per_page=50&start_date={today}"
    shows, pages = [], 0
    while url and pages < max_pages:
        txt = fetch.get(url, accept="application/json")
        if not txt or not txt.lstrip().startswith("{"):
            break
        try:
            got, nxt = parse_tribe(txt)
        except ValueError:
            break
        shows += got
        pages += 1
        url = nxt if nxt and _site(nxt) == _site(root) else None
    return shows


def read_venue(urls, fetch, today, name=None):
    """Try a venue's calendar pages in order (its own site first, then a seller's venue page) and return the first
    that reads: (shows, method). urls: a URL or a list of them. name: the venue, for feeds that cover several rooms.
    Sports games are left out."""
    urls = [urls] if isinstance(urls, str) else [u for u in (urls or []) if u]
    why, roots_tried = "no calendar", set()
    for url in urls:
        site = _site(url)
        if not url.startswith("http") or _on(site, NEVER_READ):
            why = "not the venue's own site" if why == "no calendar" else why
            continue
        own = not _on(site, SELLER_PAGES)
        if own:
            p = urllib.parse.urlparse(url)
            root = f"{p.scheme}://{p.netloc}"
            if root not in roots_tried:
                roots_tried.add(root)
                got = [x for x in read_tribe(root, fetch, today) if not is_game(x["title"])]
                if got:
                    return got, "tribe"
        got, how = read_page(url, fetch, today, own, name)
        got = [x for x in got if not is_game(x["title"])]
        if got:
            return got, how
        why = how if how != "unreachable" or why == "no calendar" else why
    return [], why
