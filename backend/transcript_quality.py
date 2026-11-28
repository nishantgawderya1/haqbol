"""Conservative decode checks without using UTF-8 compression as a Hindi quality score."""
import re


class UnclearTranscript(ValueError):
    pass


def is_repetition_loop(text):
    # Actual decoder loops, including repeated Devanagari combining sequences.
    # Normal Hindi UTF-8 text can compress above Whisper's generic 2.4 threshold.
    if re.search(r"([^\s]{1,8})\1{7,}", text):
        return True
    tokens = re.sub(r"[।,.!?]", "", text.lower()).split()
    for size in range(1, 6):
        for start in range(max(0, len(tokens) - size * 6 + 1)):
            phrase = tokens[start:start + size]
            repetitions = 1
            while tokens[start + repetitions * size:start + (repetitions + 1) * size] == phrase:
                repetitions += 1
            if repetitions >= 6 and repetitions * size >= len(tokens) * 0.6:
                return True
    return False


def checked_text(parts):
    """parts contain text, no_speech and logprob. Never omit a negated/unclear segment."""
    text = " ".join(part["text"].strip() for part in parts).strip()
    if not text:
        return ""
    if is_repetition_loop(text):
        raise UnclearTranscript("The recognizer repeated itself. Please try a shorter recording.")
    for part in parts:
        if part.get("logprob", 0) < -1.0 or (part.get("no_speech", 0) >= 0.65 and part.get("logprob", 0) < -0.8):
            raise UnclearTranscript("Part of this recording was unclear. Please repeat a short answer; nothing was filled in.")
    return text
