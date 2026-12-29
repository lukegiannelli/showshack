#!/usr/bin/env python3
"""Offline tests for the daily refresh (scripts/refresh_core.py, scripts/feeds.py, scripts/ingest.py).
No network. Run: python3 -m unittest discover -s tests -p 'test_*.py'"""
import json, os, sys, unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "scripts"))
import feeds
import ingest
import refresh_core as rc
import venue_sites


def ev(**k):
    base = {"id": "x", "title": "Act", "artists": None, "kind": "concert", "genres": [], "venue": "Venue", "city": "Santa Ana",
            "lat": None, "lon": None, "start": "2027-01-10", "end": None, "time": None, "priceFrom": None, "priceTo": None,
            "priceEst": False, "priceSrc": None, "url": None, "status": "on sale"}
    base.update(k)
    return base


class Links(unittest.TestCase):
    def test_ranks(self):
        R = rc.link_rank
        self.assertEqual(R("https://www.ticketmaster.com/merkules-anaheim-california-02-02-2027/event/0900653C"), 5)
        self.assertEqual(R("https://www.axs.com/events/12345/disney-on-ice-tickets"), 5)
        self.assertEqual(R("https://www.anoisewithin.org/play/as-you-like-it/"), 4)
        self.assertEqual(R("https://www.anoisewithin.org/shows/"), 2)
        self.assertEqual(R("https://bellyup.com/"), 2)
        self.assertEqual(R("https://gametime.co/eddie-9v-tickets/2-9-2027-solana-beach-ca-belly-up-tavern/events/abc"), 3)
        self.assertEqual(R("https://gametime.co/belly-up-tavern-tickets/venues/belly_up_tavern"), 2)
        self.assertEqual(R("https://www.livenation.com/venue/KovZpZAEkkIA/house-of-blues-anaheim-events"), 2)
        self.assertEqual(R("https://www.google.com/search?q=act+tickets"), 1)
        self.assertEqual(R(None), 0)
        # a venue's calendar URL from venue-sources.json is a venue page even when its path looks like a show
        self.assertEqual(R("https://club.example.com/calendar/live", "https://club.example.com/calendar/live/"), 2)

    def test_better(self):
        venue = "https://gametime.co/soda-bar-tickets/venues/soda_bar"
        tm = "https://www.ticketmaster.com/x/event/1"
        own = "https://club.example.com/events/eddie-9v-2027-02-09"
        self.assertTrue(rc.better_link(venue, tm))
        self.assertTrue(rc.better_link("https://www.vividseats.com/x-tickets/production/123", tm))
        self.assertFalse(rc.better_link(own, tm), "a venue's own show page stays")
        self.assertFalse(rc.better_link(tm, venue))


class Prices(unittest.TestCase):
    def test_kinds(self):
        self.assertIsNone(rc.price_kind(ev()))
        self.assertEqual(rc.price_kind(ev(priceFrom=40, priceSrc="ticketmaster")), "face")
        self.assertEqual(rc.price_kind(ev(priceFrom=40, priceSrc="gametime")), "resale")
        self.assertEqual(rc.price_kind(ev(priceFrom=40, priceSrc="vividseats")), "resale")
        self.assertEqual(rc.price_kind(ev(priceFrom=40, priceEst=True)), "estimate")
        self.assertEqual(rc.price_kind(ev(priceFrom=0)), "face")
        self.assertEqual(rc.price_kind(ev(priceFrom=40, priceSrc="venue")), "face")
        self.assertEqual(rc.price_kind(ev(priceFrom=40)), "estimate", "no source = we can't vouch for it")


class Genres(unittest.TestCase):
    def test_labels(self):
        g = rc.genres_for
        self.assertEqual(g("Country", "Country"), ["country"])
        self.assertEqual(g("R&B", "Soul"), ["hiphop", "jazz"])
        self.assertEqual(g("Hip-Hop/Rap", "Undefined"), ["hiphop"])
        self.assertEqual(g("Rock", "Alternative Rock"), ["indie"])
        self.assertEqual(g("Classical", "Symphonic"), ["classical"])
        self.assertEqual(g("Undefined", "Other"), [])
        self.assertEqual(g("Popular Music"), [], "whole words only")
        self.assertEqual(g("Latin", "Regional Mexican"), ["latin"])

    def test_titles(self):
        self.assertEqual(rc.title_genres("Pacific Symphony: Beethoven"), ["classical"])
        self.assertEqual(rc.title_genres("Mariachi Sol de Mexico"), ["latin"])
        self.assertEqual(rc.title_genres("House of Pain"), [], "'house' alone isn't a genre")


class Shows(unittest.TestCase):
    def test_headliner(self):
        self.assertEqual(rc.headliner(ev(title="Eddie 9V - Capricorn Tour")), "eddie9v")
        self.assertEqual(rc.headliner(ev(title="Black Flag w/ special guests")), "blackflag")
        self.assertEqual(rc.headliner(ev(title="RL Grime", artists="New Year's Eve")), "rlgrime")

    def test_past(self):
        evs = [ev(id="a", start="2026-12-01"), ev(id="b", start="2026-12-01", end="2026-12-20"),
               ev(id="c", start="2026-01-01", recurrence={"freq": "weekly"}), ev(id="d", start="2026-12-16")]
        kept, gone = rc.drop_past(evs, "2026-12-16")
        self.assertEqual([e["id"] for e in kept], ["b", "c", "d"])
        self.assertEqual(gone, ["a"])

    def test_dedupe(self):
        evs = [ev(id="m-parish", title="Merkules", venue="The Parish, House of Blues Anaheim",
                  url="https://gametime.co/the-parish-tickets/venues/parish_la", time="7:00 PM"),
               ev(id="m-hob", title="Merkules", venue="House of Blues Anaheim",
                  url="https://www.ticketmaster.com/merkules/event/1"),
               ev(id="e-soda", title="Eddie 9V", venue="Soda Bar", url="https://gametime.co/soda/venues/soda_bar"),
               ev(id="e-belly", title="Eddie 9V", venue="Belly Up", url="https://gametime.co/belly/venues/belly_up"),
               ev(id="gg-a", title="Gimme Gimme Disco", venue="Teragram", url="https://www.ticketmaster.com/a/event/1"),
               ev(id="gg-b", title="Gimme Gimme Disco (18+)", venue="Constellation Room", url="https://www.ticketmaster.com/b/event/2"),
               ev(id="early", title="Comic", kind="comedy", venue="Improv", time="7:00 PM", url="https://improv.com/e/1"),
               ev(id="late", title="Comic", kind="comedy", venue="Improv", time="9:30 PM", url="https://improv.com/e/2")]
        kept, merged, unsure = rc.dedupe_across_venues(evs)
        ids = [e["id"] for e in kept]
        self.assertNotIn("m-parish", ids)
        keeper = next(e for e in kept if e["id"] == "m-hob")
        self.assertEqual(keeper["aka"], ["m-parish"], "stars move over")
        self.assertEqual(keeper["time"], "7:00 PM", "fills what the keeper lacks")
        self.assertEqual(keeper["venue"], "House of Blues Anaheim", "never takes the other copy's venue")
        for i in ("e-soda", "e-belly", "gg-a", "gg-b", "early", "late"):
            self.assertIn(i, ids)
        self.assertEqual(len(merged), 1)
        self.assertEqual(len(unsure), 2)


class Rooms(unittest.TestCase):
    """Broadway tours were filed under the wrong Segerstrom hall, and listed twice"""
    TM = "Segerstrom Center for the Arts-Segerstrom Hall"

    def tidy(self, evs):
        import contextlib, io, tempfile, tidy
        with tempfile.NamedTemporaryFile("w+", suffix=".json") as f:
            json.dump({"events": evs}, f); f.flush()
            old, tidy.PATH = tidy.PATH, f.name
            try:
                with contextlib.redirect_stdout(io.StringIO()):
                    tidy.main()
            finally:
                tidy.PATH = old
            return json.load(open(f.name))["events"]

    def test_wrong_hall_moves_and_merges(self):
        hall = dict(kind="theater", start="2027-01-26", time="7:30 PM")
        out = self.tidy([ev(id="a", title="Jersey Boys (Touring)", venue="Segerstrom Concert Hall", tmVenue=self.TM, tmId="x", lat=1.0, lon=1.0, priceFrom=49, priceAsOf="2026-12-22", **hall),
                         ev(id="b", title="Jersey Boys", venue="Segerstrom Hall", lat=2.0, lon=2.0, priceFrom=62, priceAsOf="2026-12-27", **hall),
                         ev(id="c", title="Jersey Boys", venue="Segerstrom Hall", lat=2.0, lon=2.0, **{**hall, "time": "2:00 PM"}),
                         ev(id="d", title="Pacific Symphony", venue="Segerstrom Concert Hall", tmVenue="Renee and Henry Segerstrom Concert Hall", lat=1.0, lon=1.0, **hall)])
        self.assertEqual(len(out), 3, "the matinee is its own show")
        both = next(e for e in out if e["time"] == "7:30 PM" and "Jersey" in e["title"])
        self.assertEqual((both["venue"], both["lat"], both["tmId"], both["priceFrom"]), ("Segerstrom Hall", 2.0, "x", 62))
        self.assertEqual({both["id"], *both["aka"]}, {"a", "b"}, "stars move over")
        self.assertEqual(next(e for e in out if e["id"] == "d")["venue"], "Segerstrom Concert Hall")

    def test_ticketmaster_adds_to_the_named_room(self):
        import tm_prices as tm
        from datetime import date
        evs = [ev(id=f"c{i}", title=f"Orchestra {i}", venue="Segerstrom Concert Hall", city="Costa Mesa", lat=1.0, lon=1.0, start=f"2027-02-0{i}") for i in (1, 2, 3)]
        evs.append(ev(id="h", title="Ballet", venue="Segerstrom Hall", city="Costa Mesa", lat=2.0, lon=2.0, start="2027-02-01"))
        t = {"id": "t1", "name": "Waitress (Touring)", "artists": [], "date": "2027-04-27", "time": "19:30", "venue": self.TM, "city": "Costa Mesa", "status": "onsale",
             "url": "https://www.ticketmaster.com/event/t1", "min": None, "max": None, "genre": "Theatre", "sub": "Musical", "seg": "Arts & Theatre"}
        data = {"events": evs}
        self.assertEqual(tm.add_missing(data, [t], date(2026, 12, 29)), 1)
        self.assertEqual(data["events"][-1]["venue"], "Segerstrom Hall")


class LastCheck(unittest.TestCase):
    def test_damage_is_caught(self):
        from check_events import problems
        good = {"id": "a", "title": "T", "venue": "V", "kind": "concert", "start": "2027-01-01", "time": None, "priceFrom": 10, "url": "https://x.com/1"}
        self.assertEqual(problems({"events": [good]}, 1), [])
        for bad in ({"title": ""}, {"start": "soon"}, {"priceFrom": "10"}, {"url": "x.com"}, {"time": 7}):
            self.assertEqual(len(problems({"events": [{**good, **bad}]})), 1, bad)
        self.assertTrue(problems({"events": [good, good]}), "same id twice")
        self.assertTrue(problems({"events": []}))
        self.assertTrue(problems({"events": [good]}, 100), "most shows gone")


class AutoAdd(unittest.TestCase):
    def test_only_venues_turned_on(self):
        import ingest
        show = lambda t, d: feeds.show(t, d, "7:00 PM", f"https://tikibaroc.com/event/{d}/")
        shows = [show("The Queers", "2027-02-13"), show("Closed for New Year's", "2027-01-01")]
        for on, n in ((True, 1), (False, 0)):
            v = {"name": "Tiki Bar", "city": "Costa Mesa", "kinds": ["concert"], "calendar": "https://tikibaroc.com/events/", **({"add": True} if on else {})}
            data = {"events": []}
            ingest.apply_feed(data, rc.Registry({"venues": [v]}, []), v, shows, "2026-12-29", {}, {"ids": set(), "added": 0})
            self.assertEqual([e["title"] for e in data["events"]], ["The Queers"][:n])


class Venues(unittest.TestCase):
    def test_registry(self):
        src = {"venues": [{"name": "A Noise Within", "city": "Pasadena", "calendar": "https://www.anoisewithin.org/shows/", "kinds": ["theater"]}]}
        evs = [ev(id="a", venue="A Noise Within", city=None, addr="A Noise Within, None, CA"),
               ev(id="b", venue="Club", lat=33.1, lon=-117.1), ev(id="c", venue="Club", lat=33.1, lon=-117.1),
               ev(id="d", venue="Club", lat=34.0, lon=-118.0), ev(id="e", venue="Club")]
        reg = rc.Registry(src, evs)
        self.assertEqual(reg.fix(evs[0]), ["city", "address"])
        self.assertEqual((evs[0]["city"], evs[0]["addr"], evs[0]["lat"]), ("Pasadena", "A Noise Within, Pasadena, CA", None),
                         "no pin is made up")
        reg.fix(evs[4])
        self.assertEqual((evs[4]["lat"], evs[4]["lon"]), (33.1, -117.1), "pin most of our shows agree on")

    def test_split_pins_dont_spread(self):
        evs = [ev(id="b", venue="Club", lat=33.1, lon=-117.1), ev(id="d", venue="Club", lat=34.0, lon=-118.0), ev(id="e", venue="Club")]
        reg = rc.Registry({}, evs)
        reg.fix(evs[2])
        self.assertIsNone(evs[2]["lat"])

    def test_ids(self):
        self.assertEqual(rc.new_id("Eddie 9V", "Belly Up Tavern", "2027-02-09", set()), "eddie-9v-but-2027-02-09")
        self.assertEqual(rc.new_id("Eddie 9V", "Belly Up Tavern", "2027-02-09", {"eddie-9v-but-2027-02-09"}), "eddie-9v-but-2027-02-09-2")


TRIBE = json.dumps({"events": [
    {"title": "Eddie 9V", "start_date": "2027-02-09 20:00:00", "all_day": False, "cost": "$25 – $30",
     "url": "https://club.example.com/event/eddie-9v/", "website": "", "categories": [{"name": "Blues"}]},
    {"title": "Brunch &amp; Jazz", "start_date": "2027-02-10 00:00:00", "all_day": True, "cost": "Free",
     "url": "https://club.example.com/event/brunch/"}],
    "next_rest_url": "https://club.example.com/wp-json/tribe/events/v1/events?page=2"})

ICS = """BEGIN:VCALENDAR\r
BEGIN:VEVENT\r
DTSTART;TZID=America/Los_Angeles:20270212T193000\r
SUMMARY:Danish String Quartet\\, live\r
URL:https://hall.example.org/events/danish-string-quartet\r
CATEGORIES:Classical,Chamber\r
END:VEVENT\r
BEGIN:VEVENT\r
DTSTART:20270214T040000Z\r
SUMMARY:Late Show\r
STATUS:CANCELLED\r
END:VEVENT\r
BEGIN:VEVENT\r
DTSTART;VALUE=DATE:20270301\r
SUMMARY:Gallery Op\r
 en House\r
END:VEVENT\r
END:VCALENDAR\r
"""

PAGE = """<html><head><script type="application/ld+json">
{"@context":"https://schema.org","@graph":[{"@type":"WebPage","name":"Calendar"},
 {"@type":"MusicEvent","name":"Black Flag","startDate":"2027-01-09T20:00:00-08:00","url":"/events/black-flag",
  "offers":{"@type":"Offer","lowPrice":"32.50","highPrice":"45","priceCurrency":"USD","availability":"https://schema.org/InStock"}},
 {"@type":["Event"],"name":"Sold Out Night","startDate":"2027-01-10T21:00","offers":[{"price":20,"availability":"SoldOut"}]},
 {"@type":"ComedyEvent","name":"Comic","startDate":"2027-01-11T19:00:00-08:00","eventStatus":"https://schema.org/EventCancelled"}]}
</script></head><body><a href="/calendar/?ical=1">iCal</a><a href="https://other.example.com/x.ics">x</a></body></html>"""


AEG_JSON = json.dumps({"meta": {}, "events": [
    {"eventId": "1", "active": True, "title": {"eventTitleText": "Joey Cash", "headlinersText": "Joey Cash"},
     "eventDateTimeISO": "2026-12-16T20:00:00-08:00", "ticketPriceLow": "$0", "ticketPriceHigh": "$0",
     "ticketing": {"status": "Buy Tickets", "eventUrl": "https://www.axs.com/events/1/joey-cash-tickets"}, "venue": {"title": "The Roxy"}},
    {"eventId": "2", "active": True, "title": {"eventTitleText": "Kingdom of Giants"}, "eventDateTimeISO": "2026-12-17T19:00:00-08:00",
     "ticketPriceLow": "$25.00", "ticketPriceHigh": "$30.00",
     "ticketing": {"status": "Sold Out", "eventUrl": "https://www.axs.com/events/2/kog-tickets"}, "venue": {"title": "The Roxy"}},
    {"eventId": "3", "active": False, "title": {"eventTitleText": "Pulled"}, "eventDateTimeISO": "2026-12-18T19:00:00-08:00",
     "ticketing": {}, "venue": {"title": "The Roxy"}}]})
AEG_PAGE = '<div class="c-axs-events__container" data-file="https://aegwebprod.blob.core.windows.net/json/events/81/events.json" data-id="1"></div>'
BASKER_PAGE = '<script src="https://themes.baskercdn.com/files/x/bundle.js"></script><event-calendar data-component default-venue="laphil">'
BASKER_JSON = json.dumps({"docs": [
    {"displayTitle": "Chanticleer", "startDate": "2026-12-17T04:00:00.000Z", "startDateLocalAsUTC": "2026-12-16T20:00:00.000Z",
     "url": "/events/instances/6z04cm86/2026-12-16/chanticleer-3", "_status": "published", "hideStartTime": False,
     "attributes": {"custom": {"price_from": 39, "hide_from_calendar": "Inherit"}},
     "event": {"title": "Chanticleer", "venue": {"title": "Walt Disney Concert Hall"}}},
    {"displayTitle": "Summer Night", "startDateLocalAsUTC": "2027-07-04T20:00:00.000Z", "url": "/events/instances/a/b/c",
     "_status": "published", "attributes": {"custom": {}}, "event": {"title": "Summer Night", "venue": {"title": "Hollywood Bowl"}}},
    {"displayTitle": "Draft", "startDateLocalAsUTC": "2026-12-20T20:00:00.000Z", "_status": "draft",
     "event": {"venue": {"title": "Walt Disney Concert Hall"}}}], "nextPage": None})
EVENT_ITEMS = """<div class="eventList__wrapper list" id="list"> <div class="eventItem entry clearfix"> <div class="thumb"></div>
<div class="info clearfix"> <div class="date"> Wed. Dec 16 </div> <div class="presented-by">Troubadour Presents:</div>
<h3 class="title title-withTagline "> <a href="https://www.troubadour.com/events/detail/blackbear-1700613" title="More Info">blackbear</a> </h3>
<h4 class="tagline"> Fin Peach </h4> </div> <div class="buttons"> <a href="https://www.axs.com/events/1700613/blackbear-tickets?skin=troubadour&amp;x=1" target="_blank" class="tickets onsalenow " title="Buy Tickets for blackbear ">SOLD OUT</a></div> </div>
<div class="eventItem entry clearfix"> <div class="info clearfix"> <div class="date"> Sun. Dec 20 </div> <h3 class="title "> <a href="https://www.troubadour.com/events/detail/closed-for-the-holidays" title="More Info">CLOSED FOR THE HOLIDAYS </a> </h3> </div></div>
<div class="eventItem entry clearfix"> <div class="info clearfix"> <div class="date"> Sat. Jan 9 </div> <h3 class="title "> <a href="/events/detail/wilt-1" title="More Info">Wilt</a> </h3> </div></div>
</div>"""


class Feeds(unittest.TestCase):
    def test_tribe(self):
        shows, nxt = feeds.parse_tribe(TRIBE)
        self.assertEqual(nxt, "https://club.example.com/wp-json/tribe/events/v1/events?page=2")
        a, b = shows
        self.assertEqual((a["title"], a["start"], a["time"], a["priceFrom"], a["priceTo"], a["url"]),
                         ("Eddie 9V", "2027-02-09", "8:00 PM", 25.0, 30.0, "https://club.example.com/event/eddie-9v/"))
        self.assertEqual(rc.genres_for(*a["genres"]), ["jazz"])
        self.assertEqual((b["title"], b["time"], b["priceFrom"]), ("Brunch & Jazz", None, 0.0))

    def test_ics(self):
        a, b, c = feeds.parse_ics(ICS)
        self.assertEqual((a["title"], a["start"], a["time"], a["url"]),
                         ("Danish String Quartet, live", "2027-02-12", "7:30 PM", "https://hall.example.org/events/danish-string-quartet"))
        self.assertEqual((b["start"], b["time"], b["status"]), ("2027-02-13", "8:00 PM", "cancelled"), "UTC moves to LA time")
        self.assertEqual((c["title"], c["start"], c["time"]), ("Gallery Open House", "2027-03-01", None))

    def test_jsonld(self):
        a, b, c = feeds.parse_jsonld(PAGE, "https://club.example.com/calendar/")
        self.assertEqual((a["title"], a["start"], a["time"], a["url"], a["priceFrom"], a["priceTo"], a["kind"]),
                         ("Black Flag", "2027-01-09", "8:00 PM", "https://club.example.com/events/black-flag", 32.5, 45.0, "concert"))
        self.assertEqual((b["status"], b["time"], b["url"]), ("sold out", "9:00 PM", None))
        self.assertEqual((c["kind"], c["status"]), ("comedy", "cancelled"))
        self.assertEqual(feeds.ics_links(PAGE, "https://club.example.com/calendar/"), ["https://club.example.com/calendar/?ical=1"])

    def test_not_a_venue_site(self):
        self.assertEqual(feeds.read_venue("https://gametime.co/x/venues/y", None, "2027-01-01"), ([], "not the venue's own site"))

    def test_seller_and_own_site_order(self):
        class F:   # fake fetcher: a dict of URL -> text
            def __init__(self, pages): self.pages, self.asked = pages, []
            def get(self, url, accept="*/*"):
                self.asked.append(url)
                return self.pages.get(url)
        lnpage = PAGE.replace("club.example.com", "www.livenation.com")
        f = F({"https://www.livenation.com/venue/KovZ/club-events": lnpage})
        got, how = feeds.read_venue(["https://gametime.co/x/venues/y", "https://www.livenation.com/venue/KovZ/club-events"], f, "2027-01-01")
        self.assertEqual(how, "seller page")
        self.assertEqual({s["via"] for s in got}, {"seller page"})
        self.assertNotIn("https://www.livenation.com/wp-json/tribe/events/v1/events?per_page=50&start_date=2027-01-01", f.asked,
                         "no feed hunting on a seller's site")
        f = F({"https://club.example.com/": TICKET_PAGE})
        got, how = feeds.read_venue(["https://club.example.com/", "https://www.livenation.com/venue/KovZ/club-events"], f, "2027-01-01")
        self.assertEqual(how, "ticket links", "own site first")

    def test_squarespace(self):
        j = json.dumps({"upcoming": [{"title": "Cumbia Night", "startDate": 1802397600000, "fullUrl": "/events/cumbia-night"},
                                     {"title": "No date"}]})
        (a,) = feeds.parse_squarespace(j, "https://bar.example.com/events")
        self.assertEqual((a["title"], a["start"], a["time"], a["url"]),
                         ("Cumbia Night", "2027-02-11", "6:00 PM", "https://bar.example.com/events/cumbia-night"))

    def test_ticket_links(self):
        got = feeds.parse_ticket_links(TICKET_PAGE, "https://club.example.com/", "2027-01-01")
        self.assertEqual([(s["title"], s["start"], s["url"]) for s in got], [
            ("Eddie 9V", "2027-02-09", "https://www.ticketweb.com/event/eddie-9v-belly-up-tickets/14000001"),
            ("Lettuce", "2027-01-15", "https://www.etix.com/ticket/p/12345/lettuce"),
        ], "the dateless link and the link shown under two dates are dropped")

    def test_show_links(self):
        today = "2026-12-16"
        # Improv: date, weekday, act, time and button all inside one link to the venue's own page
        got = feeds.parse_event_links(SHOW_LINKS_IMPROV, "https://improv.com/irvine/", today)
        self.assertEqual([(s["title"], s["start"], s["time"]) for s in got], [
            ("Bo Johnson", "2026-12-16", "8:00 PM"),
            ("Steve-O", "2027-01-02", None), ("Steve-O", "2027-01-03", None),
        ], "a range gives each night; another Improv's page and the menu link are left out")
        # Whisky / Comedy Store: title link, then the date line, then a More Info link to the same page
        got = feeds.parse_event_links(SHOW_LINKS_AFTER, "https://club.example.com/", today)
        self.assertEqual([(s["title"], s["start"], s["time"], s["url"]) for s in got], [
            ("Gene Loves Jezebel", "2026-12-17", "6:00 PM", "https://club.example.com/tm-event/gene-loves-jezebel/"),
            ("Late Night at The Store", "2026-12-18", "11:30 PM", "https://club.example.com/calendar/show/3659/late-night"),
        ], "the weekly run with no date is skipped, and a date never carries over to the next show")
        # Blue Note: the date is its own link to the same page as the title link
        got = feeds.parse_event_links(SHOW_LINKS_SPLIT, "https://jazz.example.com/la/", today)
        self.assertEqual([(s["title"], s["start"]) for s in got], [
            ("A Swingin' Little Christmas", "2026-12-17"), ("A Swingin' Little Christmas", "2026-12-18"),
            ("Christmas with Niia", "2026-12-22")])

    def test_show_links_are_last_resort(self):
        class F:
            def __init__(self, pages): self.pages = pages
            def get(self, url, accept="*/*"): return self.pages.get(url)
        got, how = feeds.read_page("https://improv.com/irvine/", F({"https://improv.com/irvine/": SHOW_LINKS_IMPROV}), "2026-12-16", True)
        self.assertEqual((how, len(got)), ("show links", 3))

    def test_aeg_feed(self):
        a, b = feeds.parse_aeg(AEG_JSON, "The Roxy Theatre")
        self.assertEqual((a["title"], a["start"], a["time"], a["url"], a["priceFrom"], a["status"]),
                         ("Joey Cash", "2026-12-16", "8:00 PM", "https://www.axs.com/events/1/joey-cash-tickets", None, None),
                         "$0 means no price listed, not free")
        self.assertEqual((b["priceFrom"], b["priceTo"], b["status"]), (25.0, 30.0, "sold out"))
        class F:
            def __init__(self, pages): self.pages = pages
            def get(self, url, accept="*/*"): return self.pages.get(url)
        f = F({"https://www.theroxy.com/shows": AEG_PAGE,
               "https://aegwebprod.blob.core.windows.net/json/events/81/events.json": AEG_JSON})
        got, how = feeds.read_venue("https://www.theroxy.com/shows", f, "2026-12-16", "The Roxy Theatre")
        self.assertEqual((how, len(got)), ("aeg", 2))

    def test_aeg_feed_keeps_the_named_room(self):
        j = json.loads(AEG_JSON)
        j["events"][1]["venue"]["title"] = "The Novo"
        got = feeds.parse_aeg(json.dumps(j), "The Roxy Theatre")
        self.assertEqual([s["title"] for s in got], ["Joey Cash"])

    def test_laphil_feed(self):
        got, nxt = feeds.parse_basker(BASKER_JSON, "https://www.laphil.com/", "Walt Disney Concert Hall")
        self.assertEqual([(s["title"], s["start"], s["time"], s["url"], s["priceFrom"]) for s in got], [
            ("Chanticleer", "2026-12-16", "8:00 PM", "https://www.laphil.com/events/instances/6z04cm86/2026-12-16/chanticleer-3", 39.0)],
            "the Bowl's show and the unpublished one are left out")
        self.assertIsNone(nxt)
        class F:
            def __init__(self, pages): self.pages, self.asked = pages, []
            def get(self, url, accept="*/*"):
                self.asked.append(url)
                return self.pages.get(url)
        f = F({"https://www.hollywoodbowl.com/events/performances": BASKER_PAGE,
               "https://www.hollywoodbowl.com/api/event-instances.json?depth=2&limit=50&page=1": BASKER_JSON})
        got, how = feeds.read_venue("https://www.hollywoodbowl.com/events/performances", f, "2026-12-16", "Hollywood Bowl")
        self.assertEqual((how, [s["title"] for s in got]), ("laphil", ["Summer Night"]))

    def test_event_list(self):
        got = feeds.parse_event_items(EVENT_ITEMS, "https://www.troubadour.com/events", "2026-12-16")
        self.assertEqual([(s["title"], s["start"], s["url"], s["status"]) for s in got], [
            ("blackbear", "2026-12-16", "https://www.axs.com/events/1700613/blackbear-tickets?skin=troubadour&x=1", "sold out"),
            ("Wilt", "2027-01-09", "https://www.troubadour.com/events/detail/wilt-1", None)],
            "the title is the headliner, not the opener; the closed night is left out")

    def test_games_are_not_shows(self):
        self.assertTrue(feeds.is_game("Anaheim Ducks v Vancouver Canucks"))
        self.assertTrue(feeds.is_game("Anaheim Ducks vs. Colorado Avalanche"))
        self.assertFalse(feeds.is_game("Greta Van Fleet"))
        self.assertFalse(feeds.is_game("Comedians vs. Critics"))
        self.assertTrue(feeds.same_venue("Fonda Theatre", "The Fonda Theatre"))
        self.assertFalse(feeds.same_venue("Hollywood Bowl", "Walt Disney Concert Hall"))

    def test_price_text(self):
        self.assertEqual(feeds.price_range("$15 adv / $20 dos"), (15.0, 20.0))
        self.assertEqual(feeds.price_range("Sold out"), (None, None))


TICKET_PAGE = """<html><body>
<article><h3>Eddie 9V</h3><p>Tuesday, Feb 9</p><a href="https://www.ticketweb.com/event/eddie-9v-belly-up-tickets/14000001">Buy Tickets</a></article>
<article><h3>Lettuce</h3><p>1/15/27 · 8 PM</p><a href="https://www.etix.com/ticket/p/12345/lettuce">Lettuce</a></article>
<article><h3>Gift cards</h3><a href="https://www.ticketweb.com/event/gift-card/1">Buy</a></article>
<article><p>Mar 1</p><a href="https://www.axs.com/events/999/two-dates">Tickets</a></article>
<article><p>Mar 2</p><a href="https://www.axs.com/events/999/two-dates">Tickets</a></article>
</body></html>"""


SHOW_LINKS_IMPROV = """<nav><a href="/irvine/comics/">All comics</a><a href="/brea/comic/someone/">Dec 16 Wed Someone 8pm</a></nav>
<ul><li><a href="https://improv.com/irvine/comic/bo+johnson/">Dec 16 <em>Wed</em> Bo Johnson 8:00pm Buy Now</a></li>
<li><a href="https://improv.com/irvine/comic/steve-o/">Jan 2-3 <em>Sat-Sun</em> Steve-O 3 shows Buy Now</a></li></ul>"""
SHOW_LINKS_AFTER = """<div class="show"><h2><a href="/tm-event/gene-loves-jezebel/">Gene Loves Jezebel</a></h2>
<p>Thu December 17, 2026 6:00 PM PST (Doors: 6:00 PM)</p><hr><p>$25</p>
<a href="https://www.ticketweb.com/event/gene-loves-jezebel/1">Buy Tickets</a> <a href="/tm-event/gene-loves-jezebel/">More Info</a></div>
<div class="show"><h3><a href="/shows/sunday-company">The Sunday Company</a></h3><p>Sundays @ 7:30pm</p></div>
<div class="show"><h2><a href="/calendar/show/3659/late-night">Late Night at The Store</a></h2><span>Low Ticket Warning</span>
<p>Friday, December 18, 11:30 PM</p><a href="/calendar/show/3659/late-night">More Info</a></div>"""
SHOW_LINKS_SPLIT = """<li><a href="https://jazz.example.com/la/tm-event/lynch-xmas/" title="more info">Dec 17 - 18</a></li>
<h3><a href="https://jazz.example.com/la/tm-event/lynch-xmas/">A Swingin' Little Christmas</a></h3>
<a href="https://jazz.example.com/la/tm-event/lynch-xmas/">Tickets</a>
<li><a href="https://jazz.example.com/la/tm-event/niia-3/">Dec 22</a></li>
<h3><a href="https://jazz.example.com/la/tm-event/niia-3/">Christmas with Niia</a></h3>"""


class VenueSites(unittest.TestCase):
    def test_names_the_venue(self):
        ok = venue_sites.names_venue
        self.assertTrue(ok("<title>The Roxy Theatre | West Hollywood</title>", "The Roxy Theatre"))
        self.assertTrue(ok('<meta property="og:site_name" content="Pappy &amp; Harriet\'s">', "Pappy & Harriet's"))
        self.assertFalse(ok("<title>Domain for sale</title>", "Teragram Ballroom"))
        self.assertFalse(ok("<title>Hollywood Events Theatre</title>", "Hollywood Palladium"), "generic words don't count")

    def test_candidates_from_our_data(self):
        venues = [{"name": "Lodge Room", "calendar": "https://www.vividseats.com/lodge-room-tickets--123"},
                  {"name": "Own Site Club", "calendar": "https://ownsite.example.com/events/"},
                  {"name": "One Link", "calendar": "https://gametime.co/x/venues/y"}]
        evs = [ev(venue="Lodge Room", url="https://www.lodgeroomhlp.com/shows/a"),
               ev(venue="Lodge Room", url="https://www.lodgeroomhlp.com/shows/b"),
               ev(venue="Lodge Room", url="https://www.ticketmaster.com/x/event/1"),
               ev(venue="Own Site Club", url="https://elsewhere.example.com/a"),
               ev(venue="Own Site Club", url="https://elsewhere.example.com/b"),
               ev(venue="One Link", url="https://onelink.example.com/a")]
        self.assertEqual(venue_sites.from_our_data(evs, venues), {"Lodge Room": ["https://lodgeroomhlp.com/"]})


class Apply(unittest.TestCase):
    def test_feed_upgrades_and_adds(self):
        data = {"events": [ev(id="e9", title="Eddie 9V", venue="Belly Up Tavern", start="2027-02-09",
                              url="https://gametime.co/belly-up-tavern-tickets/venues/belly_up_tavern", lat=33.0, lon=-117.2)]}
        src = {"venues": [{"name": "Belly Up Tavern", "city": "Solana Beach", "calendar": "https://bellyup.com/", "kinds": ["concert"]}]}
        reg = rc.Registry(src, data["events"])
        shows = [feeds.show("Eddie 9V", "2027-02-09", "8:00 PM", "https://bellyup.com/events/eddie-9v", 25, 30, genres=["Blues"]),
                 feeds.show("New Band", "2027-02-11", "9:00 PM", "https://bellyup.com/events/new-band", 18, None),
                 feeds.show("Old Show", "2026-12-01", "9:00 PM", "https://bellyup.com/events/old"),
                 feeds.show("VIP Parking Pass", "2027-02-12", None, "https://bellyup.com/events/parking"),
                 feeds.show("No Link", "2027-02-13", None, None)]
        stats, counters = {}, {"ids": {"e9"}, "added": 0}
        st = ingest.apply_feed(data, reg, src["venues"][0], shows, "2026-12-16", stats, counters, add=True)
        e = data["events"][0]
        self.assertEqual((e["url"], e["time"], e["timeSrc"], e["priceFrom"], e["priceTo"], e["priceSrc"], e["genres"]),
                         ("https://bellyup.com/events/eddie-9v", "8:00 PM", "venue", 25, 30, "venue", ["jazz"]))
        self.assertEqual(st["added"], 1)
        new = data["events"][1]
        self.assertEqual((new["id"], new["venue"], new["city"], new["lat"], new["src"], new["priceFrom"]),
                         ("new-band-but-2027-02-11", "Belly Up Tavern", "Solana Beach", 33.0, "venue-feed", 18))

    def test_adding_is_off_by_default(self):
        data = {"events": []}
        src = {"venues": [{"name": "Belly Up Tavern", "city": "Solana Beach", "calendar": "https://bellyup.com/", "kinds": ["concert"]}]}
        counters = {"ids": set(), "added": 0}
        ingest.apply_feed(data, rc.Registry(src, []), src["venues"][0],
                          [feeds.show("New Band", "2027-02-11", "9:00 PM", "https://bellyup.com/events/new-band")], "2026-12-16", {}, counters)
        self.assertEqual(data["events"], [])
        self.assertEqual(counters["would_add"], ["Belly Up Tavern · 2027-02-11 · New Band"])

    def test_clean_up(self):
        data = {"events": [ev(id="p", start="2026-01-01", priceFrom=30, priceSrc="gametime"),
                           ev(id="q", title="Pacific Symphony: Copland", priceFrom=30, priceSrc="gametime")]}
        rep = {}
        ingest.clean_up(data, rc.Registry({}, data["events"]), "2026-12-16", rep)
        self.assertEqual([e["id"] for e in data["events"]], ["q"])
        self.assertEqual((data["events"][0]["priceKind"], data["events"][0]["genres"]), ("resale", ["classical"]))
        self.assertEqual(rep["past"], ["p"])


if __name__ == "__main__":
    unittest.main()
