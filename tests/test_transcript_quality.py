import unittest
from backend.transcript_quality import checked_text, UnclearTranscript


class TranscriptQualityTests(unittest.TestCase):
    def test_legitimate_hindi_is_not_rejected_for_utf8_compression(self):
        parts=[{"text":"मैंने कुर्ला में रमेश ठेकेदार के साथ काम किया।", "compression":2.7,"no_speech":0.03,"logprob":-0.25},
               {"text":"मैंने बाईस दिन काम किया।", "compression":2.7,"no_speech":0.03,"logprob":-0.25}]
        self.assertIn("बाईस दिन",checked_text(parts))

    def test_phonetic_and_phrase_loops_are_rejected(self):
        for text in ["मैंने कुन्स"+"्ट"*50,"एक दिन की "+"अच्या सो "*20]:
            with self.assertRaises(UnclearTranscript):checked_text([{"text":text}])

    def test_uncertain_negation_is_not_silently_removed(self):
        with self.assertRaises(UnclearTranscript):
            checked_text([{"text":"हाँ", "logprob":-0.2},{"text":"लेकिन पैसे नहीं मिले", "logprob":-1.4}])

    def test_empty_is_empty_and_clear_short_reply_survives(self):
        self.assertEqual(checked_text([]),"")
        self.assertEqual(checked_text([{"text":"हाँ, सही है।","no_speech":0.7,"logprob":-0.2}]),"हाँ, सही है।")
