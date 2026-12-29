#!/usr/bin/env python3
"""Shared rules for the daily refresh (scripts/ingest.py) and the Ticketmaster pass (scripts/tm_prices.py).

Pure functions only: no network, no file writes. Everything here is covered by tests/test_refresh.py.

  link_rank(url)        how good a ticket link is (event page from the seller > resale event page > venue page > search)
  better_link(a, b)     True when b should replace a
  price_kind(e)         "face" | "resale" | "estimate" | None, from where the price came from
  genres_for(*labels)   the app's genre keys for a set of seller labels (Ticketmaster genre + sub-genre, schema.org, iCal)
  headliner(e)          the act a show is "for", used to catch one show listed at two venues the same night
  Registry              one record per venue: official name, city, and a map pin taken only from data we already have
  dedupe_across_venues  drop a weak copy of a show listed at a second venue the same night
  drop_past             shows that ended before today (recurring series stay)

Never invents a price, a time or a coordinate. Never renames an id.
"""
import re, unicodedata, urllib.parse
from collections import Counter

# ---------------------------------------------------------------- links
# Sellers whose event pages are the primary ticket (face value, the venue's own box office partner).
PRIMARY = ("ticketmaster.com", "livenation.com", "axs.com", "ticketweb.com", "etix.com", "eventbrite.com", "dice.fm",
           "seetickets.us", "tixr.com", "frontgatetickets.com", "prekindle.com", "ticketsauce.com", "showclix.com",
           "universe.com", "eventim.us", "tickets.songkick.com", "holdmyticket.com", "ticketstripe.com", "todaytix.com",
           "comedy.tickets", "simpletix.com", "ticketleap.com", "venuepilot.co", "ovationtix.com", "audienceview.com",
           "tix.com", "thundertix.com", "ticketfly.com", "tickets.com", "evenue.net", "ticketbud.com", "posh.vip",
           "shotgun.live", "ra.co", "app.discotech.me", "leapevents.com")
# Resale marketplaces: an event page there is a real link, but the price is a resale price (often above face).
RESALE = ("gametime.co", "vividseats.com", "stubhub.com", "seatgeek.com", "tickpick.com", "viagogo.com",
          "ticketnetwork.com", "megaseats.com", "rateyourseats.com", "ticketsmarter.com", "scorebig.com")
# Pages that list a venue's whole calendar instead of one show.
VENUE_PAGE = re.compile(r"gametime\.co/[^?#]*/venues/|vividseats\.com/[^?#]*-tickets-[^?#]*--\d+/?$|livenation\.com/venue/"
                        r"|axs\.com/(?:[a-z]{2}/)?venues/|ticketmaster\.com/(?:[^?#]*/)?venue/|comedy\.tickets/venue/"
                        r"|stubhub\.com/[^?#]*-tickets/venue/|seatgeek\.com/venues/|songkick\.com/venues/|bandsintown\.com/v/",
                        re.I)
SEARCH = re.compile(r"google\.[a-z.]+/search|bing\.com/search|duckduckgo\.com", re.I)
# Paths that are a calendar or a homepage, not one show (on a venue's own site)
LISTING_PATH = re.compile(r"^/?(?:(?:[a-z-]+/)?(?:shows?|events?|calendar|upcoming|tickets?|whats-on|schedule|concerts?|"
                          r"comedy|music|live-music|season|performances?|lineup|list|month|all-events|events-calendar)/?)?$", re.I)

RANK_NAMES = {0: "none", 1: "search", 2: "venue page", 3: "resale event page", 4: "event page", 5: "seller event page"}


def host(u):
    try:
        h = (urllib.parse.urlparse(str(u or "")).hostname or "").lower()
    except ValueError:
        return ""
    return h[4:] if h.startswith("www.") else h


def _on(h, domains):
    return any(h == d or h.endswith("." + d) for d in domains)


def link_rank(u, venue_calendar=None):
    """5 seller event page · 4 other event page (venue's own show page) · 3 resale event page · 2 venue page · 1 search · 0 none"""
    u = str(u or "").strip()
    if not u.startswith(("http://", "https://")):
        return 0
    if SEARCH.search(u):
        return 1
    if VENUE_PAGE.search(u):
        return 2
    p = urllib.parse.urlparse(u)
    h = host(u)
    if venue_calendar and _same_page(u, venue_calendar):
        return 2
    if _on(h, RESALE):
        return 3
    if _on(h, PRIMARY):
        return 5 if len(p.path.strip("/")) > 0 else 2
    # a venue's own site: a deep show page is an event page, its calendar or homepage is a venue page
    return 2 if LISTING_PATH.match(p.path or "/") and not p.query else 4


def _same_page(a, b):
    pa, pb = urllib.parse.urlparse(a), urllib.parse.urlparse(b)
    return host(a) == host(b) and pa.path.rstrip("/") == pb.path.rstrip("/")


def better_link(old, new, venue_calendar=None):
    """True when new should replace old: it ranks higher AND old isn't already a real primary event page.
    A venue's own show page (4) is kept over a seller's page (5): both are the real show, and the venue's page often
    has the set times and the box office the seller doesn't. Resale (3) and anything weaker gets replaced."""
    o, n = link_rank(old, venue_calendar), link_rank(new, venue_calendar)
    return n > o and o <= 3


# ---------------------------------------------------------------- prices
FACE_SRC = {"ticketmaster", "axs", "livenation", "venue", "official", "dice", "eventbrite", "seetickets", "tixr",
            "etix", "ticketweb", "comedy.tickets", "prekindle", "songkick", "todaytix", "universe"}
RESALE_SRC = {"gametime", "vividseats", "stubhub", "seatgeek", "tickpick", "viagogo"}


def price_kind(e):
    """What the price on a show is: face value from the seller, a resale price, or our estimate. None = no price."""
    if e.get("priceFrom") is None:
        return None
    if e.get("priceFrom") == 0:
        return "face"   # free
    if e.get("priceEst"):
        return "estimate"
    src = str(e.get("priceSrc") or "").lower()
    if src in RESALE_SRC or any(src.startswith(r) for r in RESALE_SRC):
        return "resale"
    if src in FACE_SRC or src.startswith("venue") or src.startswith("feed"):
        return "face"
    return "face" if src else "estimate"   # no source recorded = we can't vouch for it


# ---------------------------------------------------------------- genres
# App genre keys (app.js GENRES): electronic hiphop indie reggae latin pop jazz country classical
# Order matters only for readability; every label that matches adds its key.
GENRE_RULES = [
    ("hip-hop", "hiphop"), ("hip hop", "hiphop"), ("rap", "hiphop"), ("r&b", "hiphop"), ("rnb", "hiphop"),
    ("dance/electronic", "electronic"), ("electronic", "electronic"), ("edm", "electronic"), ("house", "electronic"),
    ("techno", "electronic"), ("trance", "electronic"), ("dubstep", "electronic"), ("drum & bass", "electronic"),
    ("latin", "latin"), ("regional mexican", "latin"), ("banda", "latin"), ("mariachi", "latin"), ("cumbia", "latin"),
    ("reggaeton", "latin"), ("salsa", "latin"), ("norteño", "latin"), ("norteno", "latin"),
    ("reggae", "reggae"), ("ska", "reggae"), ("dancehall", "reggae"), ("island", "reggae"),
    ("pop", "pop"), ("k-pop", "pop"),
    ("jazz", "jazz"), ("blues", "jazz"), ("soul", "jazz"), ("funk", "jazz"),
    ("rock", "indie"), ("alternative", "indie"), ("metal", "indie"), ("punk", "indie"), ("indie", "indie"),
    ("emo", "indie"), ("hardcore", "indie"), ("grunge", "indie"), ("shoegaze", "indie"), ("folk", "indie"),
    ("singer-songwriter", "indie"),
    ("country", "country"), ("bluegrass", "country"), ("americana", "country"), ("honky", "country"),
    ("classical", "classical"), ("symphony", "classical"), ("orchestra", "classical"), ("opera", "classical"),
    ("chamber", "classical"), ("philharmonic", "classical"),
]
GENRE_KEYS = ("electronic", "hiphop", "indie", "reggae", "latin", "pop", "jazz", "country", "classical")
# words that look like a genre but aren't one on a seller's label
_NOT_GENRE = {"undefined", "other", "miscellaneous", "music", "", "festival", "comedy", "theatre", "family", "world"}


def genres_for(*labels):
    """Seller labels -> app genre keys. Whole-word matches only, so "pop" doesn't hit "popular" and "house" doesn't hit
    "House of Blues". Only for labels that are genres (Ticketmaster genre/sub-genre, schema.org genre, iCal CATEGORIES);
    never for show titles, which name venues and tours as often as styles."""
    out = set()
    for lab in labels:
        lab = str(lab or "").lower().strip()
        if lab in _NOT_GENRE:
            continue
        for key, g in GENRE_RULES:
            if re.search(r"(?<![a-z])" + re.escape(key) + r"(?![a-z])", lab):
                out.add(g)
    return sorted(out)


# Strong title words only: a show whose title says "Mariachi" or "Symphony" is that genre. Used only when a show has
# no genre from any seller. Deliberately short: a wrong genre chip is worse than none.
TITLE_GENRE = [(re.compile(r"\bmariachi\b|\bbanda\b|\bcumbia\b|\breggaet[oó]n\b|\bnorte[nñ]o\b", re.I), "latin"),
               (re.compile(r"\bsymphony\b|\bphilharmonic\b|\borchestra\b|\bopera\b|\bquartet\b|\bbach\b|\bbeethoven\b|\bmozart\b", re.I), "classical"),
               (re.compile(r"\bjazz\b|\bbig band\b", re.I), "jazz"),
               (re.compile(r"\breggae\b", re.I), "reggae"),
               (re.compile(r"\bbluegrass\b|\bhonky[- ]tonk\b|\bline danc", re.I), "country"),
               (re.compile(r"\b(?:dj|djs)\b|\btechno\b|\bhouse music\b|\brave\b", re.I), "electronic")]


def title_genres(title):
    return sorted({g for rx, g in TITLE_GENRE if rx.search(str(title or ""))})


# ---------------------------------------------------------------- shows
def norm(s):
    s = unicodedata.normalize("NFKD", str(s or "")).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "", s)


_TOUR = re.compile(r"\s+(?:-|–|—|:|\||w/|with|feat\.?|ft\.?|featuring|presents?|plus|\+|&amp;)\s+.*$", re.I)
_TOURWORD = re.compile(r"\b(?:the\s+)?[\w' ]*\btour\b.*$|\blive\b.*$|\(.*?\)|\[.*?\]", re.I)
MUSIC_KINDS = {"concert", "club", "festival", "comedy"}


def headliner(e):
    """The act's name, normalized: the title up to the tour name / openers. The artists field is only a fallback for a
    show with no title: it is sometimes a theme ("New Year's Eve"), which would tie unrelated shows together."""
    h = _TOUR.sub("", str(e.get("title") or ""))
    if not h.strip():
        arts = e.get("artists")
        if isinstance(arts, str):
            arts = [a for a in re.split(r",|·|/", arts) if a.strip()]
        h = arts[0] if arts else ""
    return norm(_TOURWORD.sub("", h))


def is_recurring(e):
    return bool(e.get("recurrence"))


def drop_past(events, today):
    """Shows that ended before today (dated, not recurring). Returns (kept, dropped_ids)."""
    kept, gone = [], []
    for e in events:
        last = e.get("end") or e.get("start")
        if not is_recurring(e) and last and last < today:
            gone.append(e.get("id"))
        else:
            kept.append(e)
    return kept, gone


# ---------------------------------------------------------------- venues
class Registry:
    """One record per venue. City from venue-sources.json; pin only from coordinates our own shows at that venue
    already agree on (so a pin is never made up). Aliases map other spellings to the official name."""

    ALIAS = {"Cal Coast Credit Union Amphitheater": "Cal Coast Credit Union Open Air Theatre"}

    def __init__(self, sources, events):
        self.v = {}
        for s in (sources or {}).get("venues", []):
            if s.get("name"):
                self.v[norm(s["name"])] = {"name": s["name"], "city": s.get("city"), "calendar": s.get("calendar"),
                                           "kinds": s.get("kinds") or [], "pin": None}
        pins = {}
        for e in events:
            k = norm(self.ALIAS.get(e.get("venue"), e.get("venue")))
            if isinstance(e.get("lat"), (int, float)) and isinstance(e.get("lon"), (int, float)) and not e.get("recurrence"):
                pins.setdefault(k, Counter())[(round(e["lat"], 4), round(e["lon"], 4))] += 1
            if k and k not in self.v and e.get("venue"):
                self.v[k] = {"name": e["venue"], "city": None, "calendar": None, "kinds": [], "pin": None}
            if k in self.v and not self.v[k]["city"] and e.get("city"):
                self.v[k]["city"] = e["city"]
        for k, c in pins.items():
            if k in self.v:
                (pin, n), = c.most_common(1)
                # a pin counts when most of our shows at the venue agree on it (a stray wrong pin doesn't spread)
                if n * 2 > sum(c.values()):
                    self.v[k]["pin"] = pin

    def get(self, name):
        return self.v.get(norm(self.ALIAS.get(name, name)))

    def fix(self, e):
        """Fill a show's missing city / pin / address from its venue's record. Returns a list of what changed."""
        r = self.get(e.get("venue"))
        if not r:
            return []
        did = []
        if e.get("venue") in self.ALIAS:
            e["venue"] = self.ALIAS[e["venue"]]; did.append("venue name")
        if not e.get("city") and r["city"]:
            e["city"] = r["city"]; did.append("city")
        if e.get("lat") is None and e.get("lon") is None and r["pin"] and not e.get("recurrence"):
            e["lat"], e["lon"] = r["pin"]; did.append("pin")
        a = str(e.get("addr") or "")
        if a and (", None," in a or a.startswith("None")) and e.get("city"):
            e["addr"] = f"{e['venue']}, {e['city']}, CA"; did.append("address")
        return did


# ---------------------------------------------------------------- one show, two venues, same night
def _score(e, reg):
    cal = (reg.get(e.get("venue")) or {}).get("calendar") if reg else None
    return (link_rank(e.get("url"), cal), bool(e.get("time")), e.get("priceFrom") is not None and not e.get("priceEst"),
            e.get("lat") is not None, -len(str(e.get("id") or "")))


# Ticketmaster room name -> ours, where one address has several of our venues and names alone are too close to tell apart.
# (Broadway tours and ballet play Segerstrom Hall; the orchestras play the Concert Hall across the plaza.)
TM_ROOMS = {"Segerstrom Center for the Arts-Segerstrom Hall": "Segerstrom Hall"}


def dedupe_across_venues(events, reg=None, stars_alias=True):
    """Same headliner, same date, different venues. A touring act plays one room a night, so one copy is wrong.
    Drop a copy only when we can tell which is right: the keeper has a real event link (rank 3+) and the copy has only a
    venue page / search / no link, or both copies share the same ticket link. Anything else is left for a person and
    reported. The keeper gets the dropped ids in "aka" so the app can move stars over. Returns (kept, merged, unsure)."""
    groups = {}
    for i, e in enumerate(events):
        if e.get("kind") not in MUSIC_KINDS or is_recurring(e) or not e.get("start"):
            continue
        h = headliner(e)
        if len(h) < 4:
            continue
        groups.setdefault((h, e["start"]), []).append(i)
    drop, merged, unsure = set(), [], []
    for (h, d), idx in groups.items():
        venues = {norm(events[i].get("venue")) for i in idx}
        if len(venues) < 2:
            continue
        idx.sort(key=lambda i: _score(events[i], reg), reverse=True)
        keep = events[idx[0]]
        krank = _score(keep, reg)[0]
        for j in idx[1:]:
            o = events[j]
            if norm(o.get("venue")) == norm(keep.get("venue")):
                continue   # same room twice is tidy.py's job (early + late sets are real)
            orank = _score(o, reg)[0]
            same_link = o.get("url") and o.get("url") == keep.get("url")
            if (krank >= 3 and orank <= 2) or same_link:
                for k, v in o.items():
                    if keep.get(k) in (None, "", []) and v not in (None, "", []) and k not in ("venue", "city", "lat", "lon", "addr", "id"):
                        keep[k] = v
                if stars_alias:
                    keep["aka"] = sorted(set(keep.get("aka") or []) | {o["id"]} | set(o.get("aka") or []))
                drop.add(j)
                merged.append((o.get("id"), keep.get("id")))
            else:
                unsure.append((keep.get("id"), o.get("id")))
    return [e for i, e in enumerate(events) if i not in drop], merged, unsure


# ---------------------------------------------------------------- ids
def slug(s, n=40):
    s = unicodedata.normalize("NFKD", str(s or "")).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")[:n].strip("-")


def venue_code(name):
    words = [w for w in re.split(r"[^a-z0-9]+", unicodedata.normalize("NFKD", str(name or "")).encode("ascii", "ignore").decode().lower()) if w and w not in ("the", "of", "at")]
    return "".join(w[0] for w in words)[:4] or "v"


def new_id(title, venue, start, taken):
    base = f"{slug(title)}-{venue_code(venue)}-{start}"
    i, out = 2, base
    while out in taken:
        out = f"{base}-{i}"; i += 1
    return out
