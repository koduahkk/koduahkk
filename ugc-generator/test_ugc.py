import unittest

import ugc

PRODUCT = {**ugc.TEMPLATE, "name": "garlic press", "i_used_it": False}


def problems(text, **changes):
    script = {"scenes": [{"headline": "", "say": text, "media": "a.jpg"}]}
    return ugc.check_script(script, {**PRODUCT, **changes})


class Tests(unittest.TestCase):
    def test_fake_experience_is_blocked_unless_true(self):
        for text in ("I've used this for weeks.", "I love it.", "I have tried ten of these."):
            self.assertTrue(problems(text), text)
            self.assertFalse(problems(text, i_used_it=True), text)

    def test_risky_claims_are_always_blocked(self):
        self.assertTrue(problems("It cures back pain.", i_used_it=True))
        self.assertFalse(problems("It is dishwasher safe."))

    def test_alignment_becomes_words(self):
        a = {"characters": list("Hi  you."),
             "character_start_times_seconds": [0, 1, 2, 3, 4, 5, 6, 7],
             "character_end_times_seconds": [1, 2, 3, 4, 5, 6, 7, 8]}
        self.assertEqual(ugc.words_from_alignment(a), [("Hi", 0, 2), ("you.", 4, 8)])

    def test_time_rounding_carries(self):
        self.assertEqual(ugc.ass_time(59.999), "0:01:00.00")

    def test_ai_media_is_disclosed(self):
        p = {**PRODUCT, "ai_media": ["a.jpg"]}
        text = ugc.disclosure_text(p, [{"media": "a.jpg"}], silent=False)
        self.assertIn("AI-generated visuals and voice", text)
        self.assertIn("commission", text)


if __name__ == "__main__":
    unittest.main()
