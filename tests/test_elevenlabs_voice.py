"""Provider contract, native voice choice and private errors, without external calls."""
import io
import json
import os
import unittest
import urllib.error
from unittest.mock import patch
from backend import elevenlabs_voice as eleven


class Response(io.BytesIO):
    def __init__(self, data, content_type="application/json"):
        super().__init__(data)
        self.headers = {"Content-Type": content_type}


class ElevenLabsTests(unittest.TestCase):
    def setUp(self):
        self.env = patch.dict(os.environ, {"ELEVENLABS_API_KEY": "test-secret-do-not-display", "ELEVENLABS_VOICE_ID": ""})
        self.env.start()
        self.addCleanup(self.env.stop)
        eleven._cache.update(key=None, at=0.0, voices=[])

    def test_native_hindi_voice_is_preferred_to_generic_defaults(self):
        voices = [
            {"voice_id": "american", "name": "Generic", "labels": {"accent": "american"}},
            {"voice_id": "indian", "name": "Indian English", "labels": {"accent": "indian"}},
            {"voice_id": "hindi", "name": "Native Hindi", "verified_languages": [{"language": "hi"}]},
        ]
        with patch.object(eleven, "_request", return_value={"voices": voices, "has_more": False}):
            self.assertEqual(eleven.selected_voice()["voice_id"], "hindi")

    def test_missing_native_voice_is_not_silently_replaced(self):
        with patch.object(eleven, "_request", return_value={"voices": [{"voice_id": "us", "labels": {"accent": "american"}}]}):
            with self.assertRaises(eleven.ElevenLabsUnavailable):
                eleven.selected_voice()

    def test_request_contract_preserves_text_and_keeps_key_in_header(self):
        with patch.dict(os.environ, {"ELEVENLABS_VOICE_ID": "myHindiVoice"}), patch.object(eleven.urllib.request, "urlopen", return_value=Response(b"mp3-audio", "audio/mpeg")) as opened:
            text = "आपने बाईस दिन काम किया था।"
            self.assertEqual(eleven.generate(text, "hi"), b"mp3-audio")
            request = opened.call_args.args[0]
            payload = json.loads(request.data)
            self.assertEqual(payload["text"], text)
            self.assertEqual(payload["model_id"], "eleven_multilingual_v2")
            self.assertNotIn("language_code", payload)  # Unsupported by Multilingual v2.
            self.assertEqual(payload["voice_settings"]["speed"], 0.95)
            self.assertIn("mp3_44100_128", request.full_url)
            self.assertNotIn("test-secret", request.full_url)
            self.assertEqual(request.get_header("Xi-api-key"), "test-secret-do-not-display")

    def test_provider_error_does_not_echo_text_or_key(self):
        error = urllib.error.HTTPError("https://api.elevenlabs.io", 401, "private provider detail", {}, io.BytesIO(b"test-secret-do-not-display"))
        with patch.object(eleven.urllib.request, "urlopen", side_effect=error):
            with self.assertRaises(eleven.ElevenLabsUnavailable) as result:
                eleven.allowance()
            self.assertNotIn("test-secret", str(result.exception))
            self.assertNotIn("private", str(result.exception))

    def test_200_json_is_not_mistaken_for_audio(self):
        with patch.dict(os.environ, {"ELEVENLABS_VOICE_ID": "voice"}), patch.object(eleven.urllib.request, "urlopen", return_value=Response(b'{"error":"quota"}')):
            with self.assertRaises(eleven.ElevenLabsUnavailable):
                eleven.generate("test", "hi")

    def test_voice_id_cannot_change_endpoint(self):
        with patch.dict(os.environ, {"ELEVENLABS_VOICE_ID": "../user/subscription"}):
            with self.assertRaises(eleven.ElevenLabsUnavailable):
                eleven.selected_voice()

    def test_options_do_not_expose_credentials(self):
        from backend.voice_service import options
        self.assertNotIn("test-secret", str(options()))

    def test_budget_read_excludes_billing_and_clamps_exhausted_allowance(self):
        with patch.object(eleven, "_request", return_value={"tier": "free", "character_limit": 100, "character_count": 110, "open_invoices": ["private"]}):
            self.assertEqual(eleven.allowance(), {"tier": "free", "remaining": 0, "overages_disabled": False})

    def test_budget_distinguishes_disabled_overages_from_unknown_settings(self):
        with patch.object(eleven,"_request",return_value={"tier":"free","character_limit":10000,"character_count":100,"max_credit_limit_extension":0}):
            self.assertTrue(eleven.allowance()["overages_disabled"])
            self.assertEqual(eleven.allowance()["remaining"],9900)


if __name__ == "__main__":
    unittest.main()
