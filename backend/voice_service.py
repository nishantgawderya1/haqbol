"""Speech providers. Keys stay on the server; cloud speech requires explicit consent."""
import asyncio
import base64
import io
import json
import os
import subprocess
import urllib.error
import urllib.request
import wave
from typing import Literal
from backend import elevenlabs_voice

Provider = Literal["local", "edge", "sarvam", "elevenlabs"]
Persona = Literal["warm", "steady"]
EDGE_VOICES = {
    ("hi", "warm"): "hi-IN-SwaraNeural",
    ("hi", "steady"): "hi-IN-MadhurNeural",
    ("en", "warm"): "en-IN-NeerjaNeural",
    ("en", "steady"): "en-IN-PrabhatNeural",
}
SARVAM_VOICES = {
    ("hi", "warm"): "aparna_hi_customer",
    ("hi", "steady"): "shubh_enhi_banking",
    ("en", "warm"): "simran_en_customer",
    ("en", "steady"): "shubh_enhi_banking",
}


class VoiceUnavailable(Exception):
    pass


class VoiceConsentRequired(Exception):
    pass


def options():
    return {"default_provider": "elevenlabs" if os.getenv("VOICE_PROVIDER") == "elevenlabs" and elevenlabs_voice.configured() else "edge", "providers": [
        {"id": "elevenlabs", "available": elevenlabs_voice.configured(), "cloud": True,
         "label": "ElevenLabs Hindi / Indian voice", "test_only": False,
         "note": "Optional server key. Uses account allowance; reply text goes to ElevenLabs. Account voice access must be checked."},
        {"id": "edge", "available": True, "cloud": True,
         "label": "Natural online voice", "test_only": True,
         "note": "Keyless third-party Edge client. Internet required; reply text goes to Microsoft. No production SLA."},
        {"id": "local", "available": True, "cloud": False,
         "label": "Basic local voice", "test_only": False,
         "note": "eSpeak NG on this server. Robotic, but no external speech service."},
        {"id": "sarvam", "available": bool(os.getenv("SARVAM_API_KEY")), "cloud": True,
         "label": "Sarvam Indian persona", "test_only": False,
         "note": "Optional server-side key and provider credits required. Never selected automatically."},
    ], "personas": [
        {"id": "warm", "label": "Warm & gentle", "voices": {"hi": EDGE_VOICES[("hi", "warm")], "en": EDGE_VOICES[("en", "warm")]}},
        {"id": "steady", "label": "Calm & steady", "voices": {"hi": EDGE_VOICES[("hi", "steady")], "en": EDGE_VOICES[("en", "steady")]}},
    ]}


async def generate_edge(text: str, language: str, persona: str) -> bytes:
    import edge_tts
    voice = EDGE_VOICES[(language, persona)]
    communicate = edge_tts.Communicate(text=text, voice=voice, rate="-5%",
                                     volume="+0%", pitch="+0Hz",
                                     connect_timeout=5, receive_timeout=12)
    audio = bytearray()
    async for chunk in communicate.stream():
        if chunk["type"] == "audio":
            audio.extend(chunk["data"])
            if len(audio) > 8 * 1024 * 1024:
                raise VoiceUnavailable("Speech response was unexpectedly large.")
    if not audio:
        raise VoiceUnavailable("The online service returned no speech.")
    return bytes(audio)


def generate_local(text: str, language: str) -> bytes:
    try:
        result = subprocess.run(["espeak-ng", "--stdout", "-v", language, "-s", "145", text],
                                capture_output=True, check=True, timeout=20)
        # espeak's streaming WAV header has an unknown length. Write a portable header.
        with wave.open(io.BytesIO(result.stdout), "rb") as source:
            channels, width, rate = source.getnchannels(), source.getsampwidth(), source.getframerate()
            pcm = source.readframes(source.getnframes())
        frame_size = channels * width
        pcm = pcm[:len(pcm) // frame_size * frame_size]
        output = io.BytesIO()
        with wave.open(output, "wb") as target:
            target.setnchannels(channels)
            target.setsampwidth(width)
            target.setframerate(rate)
            target.writeframes(pcm)
        return output.getvalue()
    except (OSError, subprocess.SubprocessError, wave.Error) as error:
        raise VoiceUnavailable("Basic speech playback is unavailable.") from error


def generate_sarvam(text: str, language: str, persona: str) -> bytes:
    key = os.getenv("SARVAM_API_KEY")
    if not key:
        raise VoiceUnavailable("Sarvam key is not configured. Use the free test voice or basic voice.")
    payload = json.dumps({"text": text, "language_code": "hi-IN" if language == "hi" else "en-IN",
                          "model": "bulbul:v4-flash", "speaker": SARVAM_VOICES[(language, persona)],
                          "pace": 0.95, "temperature": 0.4, "speech_sample_rate": 24000,
                          "output_audio_codec": "wav", "enable_preprocessing": True}).encode("utf-8")
    request = urllib.request.Request("https://api.sarvam.ai/text-to-speech", data=payload,
                                    headers={"Content-Type": "application/json", "api-subscription-key": key})
    try:
        with urllib.request.urlopen(request, timeout=18) as response:
            result = json.load(response)
        audios = result.get("audios", [])
        if len(audios) != 1:
            raise VoiceUnavailable("Sarvam returned an unexpected audio response.")
        return base64.b64decode(audios[0], validate=True)
    except urllib.error.HTTPError as error:
        # Do not echo response bodies, authorization headers or provider identifiers.
        if error.code in (401, 403):
            raise VoiceUnavailable("Sarvam authentication failed. Check the server key.") from error
        if error.code == 429:
            raise VoiceUnavailable("Sarvam quota or rate limit reached. No other cloud provider was called.") from error
        raise VoiceUnavailable("Sarvam could not produce this reply. Try the basic voice.") from error
    except (OSError, ValueError) as error:
        raise VoiceUnavailable("Sarvam is unavailable. Try the basic voice.") from error


async def synthesize(text: str, language: str, persona: Persona, provider: Provider, cloud_consent: bool):
    if provider != "local" and not cloud_consent:
        raise VoiceConsentRequired("Online speech sends reply text to its provider. Consent is required.")
    if provider == "local":
        return await asyncio.to_thread(generate_local, text, language), "audio/wav", "local"
    if provider == "sarvam":
        return await asyncio.to_thread(generate_sarvam, text, language, persona), "audio/wav", "sarvam"
    if provider == "elevenlabs":
        try:
            result = await asyncio.to_thread(elevenlabs_voice.generate, text, language)
            return result, "audio/mpeg", "elevenlabs"
        except elevenlabs_voice.ElevenLabsUnavailable as error:
            raise VoiceUnavailable(str(error)) from None
    try:
        audio = await asyncio.wait_for(generate_edge(text, language, persona), timeout=18)
        return audio, "audio/mpeg", "edge"
    except Exception as error:
        if isinstance(error, VoiceUnavailable):
            raise
        raise VoiceUnavailable("The free online voice is unavailable. You can switch to the basic voice.") from error
