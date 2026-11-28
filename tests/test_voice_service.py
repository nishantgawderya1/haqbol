"""Voice provider boundaries. No external requests or credentials are used."""
import os
import unittest
from unittest.mock import AsyncMock, patch
from backend import voice_service as voice


class VoiceBoundaryTests(unittest.IsolatedAsyncioTestCase):
    async def test_cloud_consent_precedes_any_provider_call(self):
        with patch.object(voice, "generate_edge", new_callable=AsyncMock) as edge, patch.object(voice, "generate_sarvam") as sarvam:
            for provider in ("edge", "sarvam"):
                with self.assertRaises(voice.VoiceConsentRequired):
                    await voice.synthesize("private account", "hi", "warm", provider, False)
            edge.assert_not_called()
            sarvam.assert_not_called()

    async def test_local_voice_does_not_require_cloud_consent(self):
        with patch.object(voice, "generate_local", return_value=b"RIFF-test"):
            self.assertEqual(await voice.synthesize("hello", "en", "warm", "local", False), (b"RIFF-test", "audio/wav", "local"))

    async def test_online_failure_is_sanitized_without_cross_cloud_fallback(self):
        with patch.object(voice, "generate_edge", new_callable=AsyncMock, side_effect=RuntimeError("sensitive provider internals")), patch.object(voice, "generate_sarvam") as sarvam:
            with self.assertRaises(voice.VoiceUnavailable) as error:
                await voice.synthesize("hello", "hi", "steady", "edge", True)
            self.assertNotIn("sensitive", str(error.exception))
            sarvam.assert_not_called()

    async def test_selected_persona_and_language_reach_edge(self):
        with patch.object(voice, "generate_edge", new_callable=AsyncMock, return_value=b"mp3") as edge:
            self.assertEqual(await voice.synthesize("hello", "en", "steady", "edge", True), (b"mp3", "audio/mpeg", "edge"))
            edge.assert_awaited_once_with("hello", "en", "steady")

    async def test_timeout_becomes_retryable_failure(self):
        with patch.object(voice, "generate_edge", new_callable=AsyncMock, side_effect=TimeoutError()):
            with self.assertRaises(voice.VoiceUnavailable):
                await voice.synthesize("hello", "hi", "warm", "edge", True)


class VoiceConfigurationTests(unittest.TestCase):
    def test_no_sarvam_key_is_required_or_exposed(self):
        with patch.dict(os.environ, {"SARVAM_API_KEY": ""}):
            self.assertFalse(next(p for p in voice.options()["providers"] if p["id"] == "sarvam")["available"])
            with self.assertRaises(voice.VoiceUnavailable):
                voice.generate_sarvam("hello", "hi", "warm")
        with patch.dict(os.environ, {"SARVAM_API_KEY": "never-display-this-secret"}):
            self.assertNotIn("never-display-this-secret", str(voice.options()))


if __name__ == "__main__":
    unittest.main()
