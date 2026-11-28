"""Make explicitly synthetic wage fixtures; optionally append public FLEURS human clips.

Development-only dependencies: requests, numpy and imageio-ffmpeg. No paid APIs.
The reference text is used to generate fixtures and score results, never as an ASR prompt.
"""
import concurrent.futures
import argparse
import csv
import io
import json
from pathlib import Path
import subprocess
import wave
import tarfile
import imageio_ffmpeg
import numpy as np
import requests

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "test-results/asr-comparison"
OUT.mkdir(parents=True, exist_ok=True)
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
FLEURS_REVISION = "86d16aee3bf3cff25a23a354882b8e36a721f9b1"
FLEURS_BASE = f"https://huggingface.co/datasets/google/fleurs/resolve/{FLEURS_REVISION}/data/hi_in"
# id, language, persona, reference, application check, expected result
CASES = [
    ("hi-rate", "hi", "warm", "सात सौ रुपये।", "rate", 700),
    ("hi-days", "hi", "warm", "बाईस दिन।", "days", 22),
    ("hi-correction", "hi", "warm", "बीस नहीं, बाईस दिन काम किया।", "days", 22),
    ("hi-payments", "hi", "warm", "पाँच हज़ार और तीन हज़ार रुपये मिले।", "paid", 8000),
    ("hi-yes", "hi", "warm", "हाँ, सही है।", "yes", True),
    ("hi-negative", "hi", "warm", "नहीं, यह सही नहीं है।", "yes", False),
    ("hi-unknown", "hi", "warm", "मुझे तारीख याद नहीं है।", "unknown", True),
    ("hi-approve", "hi", "warm", "मंज़ूर है।", "approval", True),
    ("hi-no-approval", "hi", "steady", "नहीं, मंज़ूर नहीं है।", "approval", False),
    ("hi-days-male", "hi", "steady", "मैंने कुल पैंतीस दिन काम किया था।", "days", 35),
    ("hi-rate-male", "hi", "steady", "एक दिन के छह सौ पचास रुपये तय हुए थे।", "rate", 650),
    ("hi-payments-male", "hi", "steady", "मुझे पाँच हज़ार और तीन हज़ार रुपये मिले हैं।", "paid", 8000),
    ("mixed-days", "hi", "warm", "मैंने construction site पर बाईस दिन काम किया।", "days", 22),
    ("mixed-rate", "hi", "steady", "मेरा daily rate सात सौ रुपये तय हुआ था।", "rate", 700),
    ("hi-story", "hi", "steady", "मैंने कुर्ला में रमेश ठेकेदार के साथ काम किया। रोज़ के सात सौ रुपये तय हुए थे। मैंने बाईस दिन काम किया। पहले पाँच हज़ार और फिर तीन हज़ार रुपये मिले। ठेकेदार एक हज़ार रुपये काटने को कह रहा है, लेकिन मैं सहमत नहीं हूँ।", "numbers", [700, 22, 5000, 3000, 1000]),
    ("en-correction", "en", "warm", "I worked twenty two days, not twenty days.", "days", 22),
    ("en-rate", "en", "steady", "Seven hundred rupees per day.", "rate", 700),
    ("en-unknown", "en", "warm", "I do not know the dates.", "unknown", True),
    ("hi-unrelated", "hi", "steady", "मुझे एक गिलास पानी चाहिए।", "unrelated", True),
]


def generate(item):
    name, language, persona, text, check, expected = item
    path = OUT / f"{name}.wav"
    if not path.exists():
        result = requests.post("http://127.0.0.1:7860/api/speak", json={
            "text": text, "language": language, "persona": persona,
            "provider": "edge", "cloud_consent": True}, timeout=40)
        result.raise_for_status()
        converted = subprocess.run([FFMPEG, "-loglevel", "error", "-i", "pipe:0", "-ac", "1", "-ar", "16000", "-f", "wav", "pipe:1"],
                                   input=result.content, capture_output=True, check=True)
        path.write_bytes(converted.stdout)
    print(name, "ready", flush=True)
    return {"id": name, "file": path.name, "language": language, "reference": text,
            "kind": "synthetic-edge-tts", "voice": persona, "check": check, "expected": expected}


def write_wav(path, samples):
    with wave.open(str(path), "wb") as output:
        output.setnchannels(1)
        output.setsampwidth(2)
        output.setframerate(16000)
        output.writeframes((np.clip(samples, -0.98, 0.98) * 32767).astype("<i2").tobytes())


def download_human_clips():
    """First six TSV-matched archive members, the same convenience sample used here.

    Google FLEURS, Hindi test split, CC-BY 4.0. Stops the archive stream after six
    WAVs; it does not download the entire archive or select by recognition score.
    """
    destination = OUT / "human-tar-manifest.json"
    if destination.exists():
        cached = json.loads(destination.read_text(encoding="utf-8"))
        if len(cached) == 6 and all((OUT / row["file"]).is_file() for row in cached):
            return
    response = requests.get(FLEURS_BASE + "/test.tsv", timeout=30)
    response.raise_for_status()
    lookup = {row[1]: row for row in csv.reader(io.StringIO(response.content.decode("utf-8")), delimiter="\t") if len(row) >= 7}
    clips = []
    with requests.get(FLEURS_BASE + "/audio/test.tar.gz", stream=True, timeout=(30, 60)) as response:
        response.raise_for_status()
        with tarfile.open(fileobj=response.raw, mode="r|gz") as archive:
            for member in archive:
                original = Path(member.name).name
                if not member.isfile() or original not in lookup:
                    continue
                row = lookup[original]
                name = f"human-tar-hi-{len(clips)}"
                with archive.extractfile(member) as source:
                    (OUT / (name + ".wav")).write_bytes(source.read())
                clips.append({"id": name, "file": name + ".wav", "reference": row[3], "language": "hi", "kind": "human-public-fleurs", "metadata": {"dataset": "google/fleurs", "revision": FLEURS_REVISION, "split": "test", "original_file": original, "gender": row[6]}})
                if len(clips) == 6:
                    break
    if len(clips) != 6:
        raise RuntimeError("The pinned archive did not supply six test clips")
    destination.write_text(json.dumps(clips, ensure_ascii=False, indent=2), encoding="utf-8")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--human", action="store_true", help="Include six public CC-BY 4.0 FLEURS Hindi clips")
    args = parser.parse_args()
    if args.human:
        download_human_clips()
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        manifest = list(pool.map(generate, CASES))
    rng = np.random.default_rng(473)
    for name in ("hi-rate", "hi-correction", "mixed-rate"):
        with wave.open(str(OUT / f"{name}.wav")) as source:
            samples = np.frombuffer(source.readframes(source.getnframes()), dtype="<i2").astype(np.float32) / 32768
        rms = float(np.sqrt(np.mean(samples ** 2)))
        noise = rng.normal(0, rms / (10 ** (15 / 20)), len(samples))
        noisy_name = name + "-noise15"
        write_wav(OUT / f"{noisy_name}.wav", samples + noise)
        row = next(r for r in manifest if r["id"] == name)
        manifest.append({**row, "id": noisy_name, "file": noisy_name + ".wav", "kind": "synthetic-tts-plus-gaussian-noise", "snr_db": 15})
    for name, samples in (("silence", np.zeros(16000 * 3)), ("noise-only", rng.normal(0, 0.025, 16000 * 3))):
        write_wav(OUT / f"{name}.wav", samples)
        manifest.append({"id": name, "file": name + ".wav", "language": "hi", "reference": "", "kind": "non-speech", "check": "empty", "expected": True})
    human = OUT / "human-tar-manifest.json"
    if not human.exists():human=OUT/'human-manifest.json'
    if human.exists():
        manifest.extend(json.loads(human.read_text(encoding="utf-8")))
    (OUT / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print("Prepared", len(manifest), "fixtures. Synthetic speech/noise is not a field trial.", flush=True)


if __name__ == "__main__":
    main()
