"""Run candidates sequentially in an isolated CPU container; never prompt test answers."""
import argparse
import gc
import hashlib
import json
from pathlib import Path
import time
import sys
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from backend.transcript_quality import checked_text, UnclearTranscript


def recheck_stored(args):
    """Apply the shipped guard to saved raw segments, without rerunning inference."""
    for name in args.models:
        output = args.root / ("results-" + name.replace("/", "--") + ".json")
        result = json.loads(output.read_text(encoding="utf-8"))
        for row in result["rows"]:
            row.setdefault("legacy_text", row["text"])
            try:
                row["text"] = checked_text(row["segments"])
                row["guard_rejected"] = False
            except UnclearTranscript:
                row["text"] = ""
                row["guard_rejected"] = True
        result["quality_guard"] = "whole-decode-v2; rechecked saved segments, inference not repeated"
        output.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")


def read_audio(path):
    from faster_whisper.audio import decode_audio
    return decode_audio(str(path), sampling_rate=16000)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=Path("/bench"))
    parser.add_argument("--models", nargs="+", default=["small", "large-v3-turbo"])
    parser.add_argument("--threads", type=int, default=6)
    parser.add_argument("--recheck-only", action="store_true")
    args = parser.parse_args()
    if args.recheck_only:
        recheck_stored(args)
        return
    from faster_whisper import WhisperModel
    from faster_whisper.vad import get_speech_timestamps
    manifest = json.loads((args.root / "manifest.json").read_text(encoding="utf-8"))
    gates = {}
    for row in manifest:
        path = args.root / row["file"]
        audio = read_audio(path)
        gates[row["id"]] = {"sha256": hashlib.sha256(path.read_bytes()).hexdigest(), "segments": get_speech_timestamps(audio)}
    (args.root / "speech-gates.json").write_text(json.dumps(gates), encoding="utf-8")
    for name in args.models:
        output = args.root / ("results-" + name.replace("/", "--") + ".json")
        if output.exists():
            cached=json.loads(output.read_text(encoding='utf-8'))
            if cached.get('complete') and len(cached.get('rows',[]))==len(manifest):
                print(name, "cached complete results, skipping", flush=True)
                continue
        print("Loading", name, flush=True)
        started = time.monotonic()
        revision = "0a363e9161cbc7ed1431c9597a8ceaf0c4f78fcf" if name == "large-v3-turbo" else None
        model = WhisperModel(name, revision=revision, device="cpu", compute_type="int8", cpu_threads=args.threads, num_workers=1, download_root="/models")
        load_time = time.monotonic() - started
        rows = []
        for row in manifest:
            started = time.monotonic()
            segments, info = model.transcribe(str(args.root / row["file"]), language=row["language"], beam_size=3,
                                              temperature=0.0, vad_filter=True, condition_on_previous_text=False,
                                              hallucination_silence_threshold=2)
            parts = list(segments)
            try:
                text = checked_text([{"text": s.text, "no_speech": s.no_speech_prob, "logprob": s.avg_logprob} for s in parts])
            except UnclearTranscript:
                text = ""
            result = {"id": row["id"], "text": text, "raw_text": " ".join(s.text.strip() for s in parts),
                      "seconds": round(time.monotonic() - started, 3), "audio_seconds": info.duration,
                      "segments": [{"text": s.text, "no_speech": s.no_speech_prob, "logprob": s.avg_logprob, "compression": s.compression_ratio} for s in parts]}
            rows.append(result)
            print(name, row["id"], result["seconds"], repr(text), flush=True)
            output.write_text(json.dumps({"model": name, "cpu_threads": args.threads, "load_seconds": round(load_time, 3), "complete": len(rows)==len(manifest), "rows": rows}, ensure_ascii=False, indent=2), encoding="utf-8")
        del model
        gc.collect()


if __name__ == "__main__":
    main()
