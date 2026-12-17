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
