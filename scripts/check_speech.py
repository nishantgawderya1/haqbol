"""Exercise the real HTTP speech path with explicitly synthetic fixtures."""
import json
import sys
import time
import urllib.error
import urllib.request
import uuid
import wave
from pathlib import Path

base = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:7860"
out = Path(sys.argv[2] if len(sys.argv) > 2 else "test-results/speech")
out.mkdir(parents=True, exist_ok=True)
sys.stdout.reconfigure(encoding="utf-8")


def post(path, data, content_type):
    request = urllib.request.Request(base + path, data=data, headers={"Content-Type": content_type})
    try:
        with urllib.request.urlopen(request, timeout=180) as response:
            return response.status, response.read()
    except urllib.error.HTTPError as error:
        return error.code, error.read()


fixtures = [
    ("story-en", "en", "I worked at a construction site. The daily rate was seven hundred rupees. I worked twenty days. I received five thousand and then three thousand rupees."),
    ("rate-hi", "hi", "सात सौ रुपये"),
    ("correction-hi", "hi", "बीस नहीं बाईस दिन काम किया"),
    ("correction-en", "en", "Not twenty. I worked twenty two days."),
    ("mixed", "hi", "मैंने construction site पर बाईस दिन काम किया।"),
    ("unrelated", "en", "I would like a cup of tea."),
]
results = []
for name, lang, text in fixtures:
    status, data = post("/api/speak", json.dumps({"text": text, "language": lang}).encode(), "application/json")
    if status != 200:
        raise RuntimeError(f"TTS failed: {status} {data!r}")
    (out / f"{name}.wav").write_bytes(data)

with wave.open(str(out / "silence.wav"), "wb") as silent:
    silent.setnchannels(1)
    silent.setsampwidth(2)
    silent.setframerate(16000)
    silent.writeframes(bytes(16000 * 2 * 3))

for path in sorted(out.glob("*.wav")):
    boundary = "haqbol-" + uuid.uuid4().hex
    lang = "hi" if path.stem.endswith("-hi") or path.stem.startswith("natural-") or path.stem == "mixed" else "en"
    body = (f'--{boundary}\r\nContent-Disposition: form-data; name="language"\r\n\r\n{lang}\r\n--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="{path.name}"\r\nContent-Type: audio/wav\r\n\r\n').encode() + path.read_bytes() + f"\r\n--{boundary}--\r\n".encode()
    started = time.monotonic()
    status, data = post("/api/transcribe", body, f"multipart/form-data; boundary={boundary}")
    result = {"file": path.name, "status": status, "wall_seconds": round(time.monotonic() - started, 2), "response": json.loads(data)}
    results.append(result)
    print(json.dumps(result, ensure_ascii=False), flush=True)

(out / "results.json").write_text(json.dumps({"fixture_type": "eSpeak NG synthetic speech, not human accent validation", "results": results}, indent=2, ensure_ascii=False), encoding="utf-8")
assert any(r["file"] == "silence.wav" and r["status"] == 422 for r in results), "Silence must not produce a fabricated transcript"
assert any(r["file"] == "unrelated.wav" and r["response"].get("text") for r in results), "ASR must transcribe actual content, not a canned wage answer"
