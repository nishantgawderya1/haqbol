"""ElevenLabs adapter. Credentials and account discovery stay on the server."""
import json
import os
import re
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

API = "https://api.elevenlabs.io"
MODEL = "eleven_multilingual_v2"
MAX_AUDIO = 8 * 1024 * 1024
_cache = {"key": None, "at": 0.0, "voices": []}
_lock = threading.Lock()


class ElevenLabsUnavailable(Exception):
    pass


def configured():
    return bool(os.getenv("ELEVENLABS_API_KEY", "").strip())


def _request(path, payload=None, audio=False):
    key = os.getenv("ELEVENLABS_API_KEY", "").strip()
    if not key:
        raise ElevenLabsUnavailable("ElevenLabs is not configured. Add the API key on the server.")
    headers = {"xi-api-key": key, "Accept": "audio/mpeg" if audio else "application/json"}
    data = None
    if payload is not None:
        headers["Content-Type"] = "application/json"
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    request = urllib.request.Request(API + path, data=data, headers=headers)
    try:
        with urllib.request.urlopen(request, timeout=20) as response:
            if audio:
                content_type = response.headers.get("Content-Type", "").lower()
                result = response.read(MAX_AUDIO + 1)
                if not result or len(result) > MAX_AUDIO or not content_type.startswith("audio/"):
                    raise ElevenLabsUnavailable("ElevenLabs returned an unusable audio response.")
                return result
            return json.load(response)
    except urllib.error.HTTPError as error:
        # Provider response bodies may contain private text or authentication details.
        if error.code in (401, 403):
            raise ElevenLabsUnavailable("ElevenLabs rejected access. Check key permissions, voice access and remaining credits.") from None
        if error.code == 429:
            raise ElevenLabsUnavailable("ElevenLabs is at its quota or rate limit. Use the basic voice or try later.") from None
        raise ElevenLabsUnavailable("ElevenLabs could not generate this reply. Try the basic voice.") from None
    except (OSError, ValueError):
        raise ElevenLabsUnavailable("ElevenLabs is unavailable. Try the basic voice.") from None


def _is_indian(voice):
    labels = voice.get("labels") or {}
    language = labels.get("language", "").lower()
    accent = labels.get("accent", "").lower()
    verified = voice.get("verified_languages") or []
    return language in ("hi", "hindi") or "indian" in accent or any(
        item.get("language") == "hi" for item in verified)


def account_voices():
    """Discover account voices only, excluding custom-rate voices. No voice is bought or added."""
    key = os.getenv("ELEVENLABS_API_KEY", "").strip()
    with _lock:
        if key and _cache["key"] == key and time.monotonic() - _cache["at"] < 300:
            return _cache["voices"]
        voices, token = [], None
        for _ in range(3):
            query = {"page_size": 100, "include_custom_rates": "false", "include_total_count": "false"}
            if token:
                query["next_page_token"] = token
            page = _request("/v2/voices?" + urllib.parse.urlencode(query))
            voices.extend(v for v in page.get("voices", []) if _is_indian(v))
            token = page.get("next_page_token")
            if not page.get("has_more") or not token:
                break
        voices.sort(key=lambda v: (not any(x.get("language") == "hi" for x in (v.get("verified_languages") or [])),
                                   (v.get("labels") or {}).get("language", "").lower() not in ("hi", "hindi"),
                                   (v.get("name") or "").lower()))
        _cache.update(key=key, at=time.monotonic(), voices=voices)
        return voices


def selected_voice():
    explicit = os.getenv("ELEVENLABS_VOICE_ID", "").strip()
    if explicit:
        if not re.fullmatch(r"[A-Za-z0-9_-]{1,128}", explicit):
            raise ElevenLabsUnavailable("The configured ElevenLabs voice ID is invalid.")
        return {"voice_id": explicit, "name": "Configured account voice"}
    voices = account_voices()
    if not voices:
        raise ElevenLabsUnavailable("No Hindi or Indian voice was found in this account. Choose one in ElevenLabs and configure its voice ID on the server.")
    return voices[0]


def allowance():
    account = _request("/v1/user/subscription")
    return {"tier": account.get("tier"), "remaining": max(0, account.get("character_limit", 0) - account.get("character_count", 0)),
            "overages_disabled": account.get("max_credit_limit_extension") in (0, "0") or account.get("can_extend_character_limit") is False}


def generate(text, language):
    voice = selected_voice()
    # v2 does not support language_code. Devanagari wording and a native Hindi/Indian
    # voice supply the language. No audio tags, acting instructions or number rewrites.
    payload = {"text": text, "model_id": MODEL,
               "voice_settings": {"stability": 0.65, "similarity_boost": 0.75,
                                  "style": 0.0, "use_speaker_boost": True, "speed": 0.95},
               "apply_text_normalization": "auto"}
    return _request("/v1/text-to-speech/" + urllib.parse.quote(voice["voice_id"], safe="") + "?output_format=mp3_44100_128",
                    payload=payload, audio=True)
