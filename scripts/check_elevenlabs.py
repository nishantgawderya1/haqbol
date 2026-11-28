"""A bounded account check and optional public Hindi sample; never prints credentials."""
import argparse
import os
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from backend import elevenlabs_voice as eleven


def load_local_config():
    path = ROOT / ".env"
    if not path.exists():
        return
    for line in path.read_text(encoding="utf-8-sig").splitlines():
        if line.lstrip().startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        if key.strip() in ("ELEVENLABS_API_KEY", "ELEVENLABS_VOICE_ID"):
            os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--voices", action="store_true", help="List account Hindi / Indian voices; no speech generated")
    parser.add_argument("--sample", type=Path, help="Save one public Hindi sample using existing allowance only")
    args = parser.parse_args()
    load_local_config()
    try:
        if args.voices:
            for voice in eleven.account_voices():
                print(voice["voice_id"], voice.get("name"), voice.get("labels", {}))
            return
        account = eleven.allowance()
        print("Account tier:", account["tier"], "Remaining allowance:", account["remaining"])
        voice = eleven.selected_voice()
        print("Selected account voice:", voice.get("name"), voice["voice_id"])
        if args.sample:
            if not account["overages_disabled"]:
                raise eleven.ElevenLabsUnavailable("The account does not confirm that metered overages are disabled. No sample was requested; keep this test within the included allowance.")
            text = "नमस्ते। मैं साथी हूँ, आपका ए आई सहायक। आप आराम से अपनी बात बताइए। आपने बाईस दिन काम किया था, और एक दिन की मज़दूरी सात सौ रुपये तय हुई थी। क्या यह सही है?"
            if account["remaining"] < len(text) + 500:
                raise eleven.ElevenLabsUnavailable("Not enough existing allowance for a test. No speech requested; no credits purchased.")
            data = eleven.generate(text, "hi")
            args.sample.parent.mkdir(parents=True, exist_ok=True)
            args.sample.write_bytes(data)
            print("Saved one Hindi sample:", args.sample.resolve(), "bytes:", len(data))
    except eleven.ElevenLabsUnavailable as error:
        print(str(error))
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
