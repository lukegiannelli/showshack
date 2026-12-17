"""Core and outer ring (scripts/rings.py) and the ring-aware 14-day target (scripts/accuracy.py). Offline."""
import os, sys, unittest
from datetime import date, timedelta
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "scripts"))
from rings import ring, outer_day, venue_rings
from accuracy import misses


class Rings(unittest.TestCase):
    def test_by_city(self):
        self.assertEqual(ring({"city": "Costa Mesa"}), "core")
        self.assertEqual(ring({"city": "Long Beach"}), "core")
        self.assertEqual(ring({"city": "Los Angeles", "lat": 34.05, "lon": -118.24}), "outer")
        self.assertEqual(ring({"city": "Ontario"}), "outer")   # inside 35 miles, but not OC

    def test_no_city_uses_distance(self):
        self.assertEqual(ring({"lat": 33.70, "lon": -117.85}), "core")
        self.assertEqual(ring({"lat": 32.72, "lon": -117.16}), "outer")
        self.assertEqual(ring({}), "outer")

    def test_outer_days(self):
        self.assertTrue(outer_day(date(2026, 12, 17)))    # Thursday
        self.assertFalse(outer_day(date(2026, 12, 18)))   # Friday

    def test_venue_rings(self):
        self.assertEqual(venue_rings([{"venue": "The Observatory", "city": "Santa Ana"}]), {"The Observatory": "core"})


class Freshness(unittest.TestCase):
    def show(self, city, seen_days_ago, start_in=3):
        t = date.today()
        return {"city": city, "start": (t + timedelta(days=start_in)).isoformat(), "time": "8:00 PM",
                "url": "https://www.ticketmaster.com/event/1", "priceFrom": 30, "priceSrc": "ticketmaster",
                "updatedAt": (t - timedelta(days=seen_days_ago)).isoformat()}

    def test_core_needs_48h(self):
        self.assertEqual(misses(self.show("Irvine", 2), date.today()), [])
        self.assertIn("unchecked", misses(self.show("Irvine", 3), date.today()))

    def test_outer_gets_4_days(self):
        self.assertEqual(misses(self.show("San Diego", 4), date.today()), [])
        self.assertIn("unchecked", misses(self.show("San Diego", 5), date.today()))

    def test_further_out(self):
        self.assertEqual(misses(self.show("San Diego", 13, start_in=40), date.today()), [])
        self.assertIn("unchecked", misses(self.show("Anaheim", 8, start_in=40), date.today()))


if __name__ == "__main__":
    unittest.main()
