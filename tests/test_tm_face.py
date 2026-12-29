import os, sys, unittest
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "scripts"))
from tm_prices import face_ranges


class FacePrice(unittest.TestCase):
    def test_fee_inclusive_only_gives_no_price(self):
        self.assertEqual(face_ranges([{"type": "standard including fees", "min": 33, "currency": "USD"}]), [])

    def test_face_range_wins_over_fee_range(self):
        r = face_ranges([{"type": "standard including fees", "min": 33}, {"type": "standard", "min": 25, "max": 44}])
        self.assertEqual([p["min"] for p in r], [25])

    def test_zero_and_foreign_currency_dropped(self):
        self.assertEqual(face_ranges([{"type": "standard", "min": 0}, {"type": "standard", "min": 20, "currency": "CAD"}]), [])

    def test_missing(self):
        self.assertEqual(face_ranges(None), [])


if __name__ == "__main__":
    unittest.main()
