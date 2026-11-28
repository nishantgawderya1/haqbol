"""Local recognition with optional reply voices. This server does not retain worker recordings."""
import asyncio
import os
import tempfile
import threading
import time
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from typing import Literal
from backend.voice_service import options as voice_options, synthesize, VoiceConsentRequired, VoiceUnavailable
from backend.transcript_quality import checked_text

state = {"status": "loading", "error": None, "model": os.getenv("WHISPER_MODEL", "large-v3-turbo")}
model = None
lock = threading.Lock()


def load_model():
    global model
    try:
        from faster_whisper import WhisperModel
        model = WhisperModel(state["model"], device="cpu", compute_type="int8",
                             download_root=os.getenv("MODEL_DIR", "/models"),
                             cpu_threads=int(os.getenv("ASR_THREADS", "6")),
                             revision=os.getenv("WHISPER_REVISION") or None)
        state.update(status="ready", error=None)
    except Exception as exc:
        state.update(status="error", error=f"{type(exc).__name__}: public model could not load. Check internet or cached model files.")


@asynccontextmanager
async def lifespan(_):
    threading.Thread(target=load_model, daemon=True).start()
    yield


app = FastAPI(title="HaqBol speech service", lifespan=lifespan)


@app.get("/api/health")
def health():
    return {"server": "running", "speech": state, "retains_audio": False}


@app.post("/api/model/retry")
def retry():
    if state["status"] != "loading":
        state.update(status="loading", error=None)
        threading.Thread(target=load_model, daemon=True).start()
    return state


def transcribe(path, language):
    from faster_whisper.audio import decode_audio
    started = time.monotonic()
    audio = decode_audio(path, sampling_rate=16000)
    if len(audio) > 65 * 16000:
        raise HTTPException(422, "Please split your account into recordings under 60 seconds.")
    with lock:
        segments, info = model.transcribe(audio, language=language, beam_size=3, temperature=0.0, vad_filter=True,
                                          condition_on_previous_text=False,
                                          hallucination_silence_threshold=2)
        rows = list(segments)
    text = checked_text([{"text": s.text, "no_speech": s.no_speech_prob, "logprob": s.avg_logprob} for s in rows])
    return {"text": text, "language": info.language, "duration": info.duration,
            "elapsed": round(time.monotonic() - started, 2),
            "model": state["model"],
            "segments": [{"start": s.start, "end": s.end, "text": s.text,
                          "no_speech_probability": s.no_speech_prob} for s in rows]}


@app.post("/api/transcribe")
async def speech(file: UploadFile = File(...), language: str = Form("hi")):
    if language not in ("hi", "en"):
        raise HTTPException(400, "Choose Hindi/Hinglish or English before recording.")
    if model is None:
        raise HTTPException(503, "Speech model is not ready. Wait for the status, or retry its download.")
    data = await file.read(12 * 1024 * 1024 + 1)
    if len(data) > 12 * 1024 * 1024:
        raise HTTPException(413, "Recording too large. Please use a shorter recording, up to 60 seconds.")
    if len(data) < 100:
        raise HTTPException(422, "No usable audio. Please record again.")
    suffix = Path(file.filename or "audio.webm").suffix[:8]
    path = None
    try:
        with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as temp:
            temp.write(data)
            path = temp.name
        result = await asyncio.to_thread(transcribe, path, language)
        if result["duration"] > 65:
            raise HTTPException(422, "Please split your account into recordings under 60 seconds.")
        if not result["text"]:
            raise HTTPException(422, "I could not hear clear speech. Move closer and try a short answer. Nothing was filled in.")
        return result
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(422, "This audio could not be understood. Try a short recording or a WAV/WebM file.")
    finally:
        if path:
            Path(path).unlink(missing_ok=True)


class SpeechText(BaseModel):
    text: str
    language: Literal["hi", "en"] = "hi"
    provider: Literal["local", "edge", "sarvam", "elevenlabs"] = "local"
    persona: Literal["warm", "steady"] = "warm"
    cloud_consent: bool = False


@app.get("/api/voices")
def voices():
    return voice_options()


@app.post("/api/speak")
async def speak(body: SpeechText):
    if not body.text.strip() or len(body.text) > 1800:
        raise HTTPException(400, "Reply must be 1–1800 characters.")
    try:
        data, media_type, provider = await synthesize(body.text, body.language, body.persona, body.provider, body.cloud_consent)
        return Response(data, media_type=media_type, headers={"X-Voice-Provider": provider, "Cache-Control": "no-store"})
    except VoiceConsentRequired as error:
        raise HTTPException(403, str(error))
    except VoiceUnavailable as error:
        raise HTTPException(503, str(error))


dist = Path(os.getenv("APP_DIST", str(Path(__file__).resolve().parent.parent / "dist")))
if dist.exists():
    app.mount("/assets", StaticFiles(directory=dist / "assets"), name="assets")

    @app.get("/{path:path}")
    def frontend(path: str):
        candidate = (dist / path).resolve()
        if candidate.is_relative_to(dist.resolve()) and candidate.is_file():
            return FileResponse(candidate)
        return FileResponse(dist / "index.html")
