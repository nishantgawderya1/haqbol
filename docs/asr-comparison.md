# Hindi and Hinglish recognition comparison

Tested on 28 November 2026 for HaqBol. This is a small application-specific comparison, not an Indian-language benchmark or a field study.

The shipped choice is **Chrome Web Speech for fast, consented desktop testing**, with **Whisper large-v3-turbo on the app server** as the explicit retry and server-only option. The app works without secret keys. Chrome sends audio to its Google-backed service; the home explanation and consent identify that destination. Uploaded helper files always go through the server.

## What was actually tested

All four candidates processed the same 30 audio files: 19 synthetic wage-related utterances, three of those with deterministic 15 dB Gaussian noise, silence, noise-only, and six public recordings of humans reading Hindi. The synthetic set uses two Hindi voices and Indian English voices, with short answers, Hinglish, corrections, payments, refusals and a longer fictional account. No answer text or wage vocabulary was passed as a recognition prompt. Language hints were Hindi or English, matching the app.

The six human clips are a convenience sample: the first six TSV-matched WAV members encountered in the pinned Google FLEURS Hindi test archive. They are not workers, interviews, a representative accent sample or worksite recordings. Gaussian noise is not construction-site noise. No hardware microphone, human listening assessment or worker usability study was performed.

| Candidate | Application checks passed | Numeric answers preserved | Human Hindi character error rate ↓ | Measured delay |
|---|---:|---:|---:|---|
| Chrome Web Speech | 21/24 | 13/14 | 4.7% | 1.32 s median after audio ends |
| Whisper large-v3-turbo, CPU int8 | 21/24 | 13/14 | 9.1% | 13.24 s median after file submission |
| Qwen3-ASR-0.6B, CPU float32 | 19/24 | 10/14 | 12.5% | 6.65 s median after file submission |
| Whisper small, CPU int8 | 11/24 | 5/14 | 21.7% | 3.20 s median after file submission |

These are observed results on one Windows host with Intel Iris Xe graphics, 16 GB host RAM, Docker allocated 8 GB, and six inference threads. No CUDA GPU was used. CPU models were tested sequentially. Loading/download time is excluded. The Chrome figures include an approximately 0.2-second lead-in and 0.9-second stop delay in the test harness; its median total including playback was 5.16 seconds. Server timings exclude playback, browser upload and model loading, so the total figures must not be compared directly. The CPU median covers nonempty results; it is not a service-level guarantee. Longer Qwen Hindi clips took up to roughly 57 seconds.

“Application checks” use the same current HaqBol parser for all four candidates. They cover numeric fields, negated yes/approval, unknowns, non-speech and an unrelated request. They are stricter than transcript similarity, but a failed parser check can be a safe clarification rather than an accepted wrong fact. “Numeric answers preserved” checks whether the required number survived ASR; for two payments, both individual amounts must be present. The longer multi-figure story is a separate application check, not one of those 14 short numeric answers. CER aggregates Unicode NFKC-normalised character edit distances across the six human references, excluding whitespace, punctuation and symbols. The per-clip outputs and failures are in [asr-results.json](asr-results.json); the references, provenance and input hashes are in [asr-fixtures.json](asr-fixtures.json).

## Failures that matter for a wage account

Chrome missed one English correction entirely. The app retries an empty/error result on the local server rather than filling a fact. Chrome also transcribed “कुल” as “कल” in one 35-day answer; the parser asked for clarification instead of dropping that potentially meaningful word.

Both Chrome and Turbo misheard “सात सौ” as “साथ सौ/सो” in the longer account. Neither is repaired to ₹700 by fuzzy matching. The worker gives a short follow-up answer and confirms the readback. Turbo returned “मन्जूर है” for one approval; the current exact approval parser rejected that spelling. A visible approval control remains available.

Qwen converted the correction “बीस नहीं, बाईस” into “20 नहीं, 20” in both clean and noisy versions. It also changed 22 days to 20 in mixed speech. That is a material risk for this task, despite its good general-language model card, so it is not shipped. A confident-looking transcript is not proof that a wage figure is right. The old small model frequently damaged Hindi number words and sometimes returned no usable result.

## Changes beyond switching the model

The previous server filtered out segments solely when Whisper’s compression ratio exceeded 2.4. A valid Hindi story exceeded that threshold and was discarded. The new guard checks actual repetition loops and poor decode scores. It rejects an entire uncertain decode rather than deleting a segment that could contain a negation. The saved Whisper segments were rechecked with this guard without rerunning inference; numeric/app scores were unchanged. The previous filter’s text remains in the local raw results as `legacy_text`.

The parser now accepts ordinary nonnumeric words such as “construction site”, “डेली रेट” and common spellings of रुपये. It distinguishes “one day” as a rate unit from a second amount and understands an explicitly affirmed English day count followed by its rejected alternative. It also rejects a contradiction such as “20 नहीं, 20” and does **not** guess misheard numeric words or silently salvage partial amounts.

The browser captures the original recording with MediaRecorder while recognition uses the same track. A service error, premature end or post-stop timeout discards partial recognition and retries that original recording on this server, with a visible and spoken explanation. A spoken no clears a pending answer. An unbound yes cannot then confirm an old value. The UI prevents concurrent edits/playback during capture, cancels capture on navigation and ignores late responses from an older recording. Model downloads are asynchronous; Chrome can work while the local fallback is loading.

Readback, explicit confirmation, unknown values and separate disputed deductions remain essential. The balance uses confirmed figures only. This upgrade does not establish legal correctness, wage recovery or production readiness.

## Alternatives researched but not live tested

- [Sarvam Saaras v4](https://docs.sarvam.ai/api-reference/speech-to-text/transcribe) documents multilingual/codemixed transcription. It requires a key; none was available. No Saaras quality or latency result is claimed, and this is not the app’s optional Sarvam **reply-voice** adapter.
- [ElevenLabs Scribe](https://elevenlabs.io/docs/api-reference/speech-to-text/convert) requires an account key. No Scribe call was made. The app’s optional ElevenLabs integration currently generates reply speech; it does not replace recognition.
- [AI4Bharat IndicConformer](https://huggingface.co/ai4bharat/indic-conformer-600m-multilingual) requires gated model access. No access terms were accepted and the model was not downloaded. Its card now directs new users toward Indic-Transcribe.
- [Trelis Tara](https://huggingface.co/Trelis/tara) targets Hindi/Hinglish; its model-card benchmark is the publisher’s evidence, not a HaqBol test. Its larger deployment needs a separate trial.

A keyed Indian-language service remains worth a controlled future comparison on the same fixtures and actual consenting worker recordings. It would be inaccurate to promise that one is better here without testing it.

## Reproduce the comparison

The research dependencies and model weights are not added to the production image. Raw recordings/results stay under ignored `test-results/asr-comparison`; public audio and model files are not committed.

1. Start the app with `docker compose up --build -d`. In a separate development Python environment install `requests`, `numpy` and `imageio-ffmpeg`. Run `python scripts/prepare_asr_comparison.py --human`. This uses the free Edge reply voice for explicitly fictional samples and downloads only six matching human WAVs from the pinned archive. The checked-in fixture hashes identify the exact tested audio; regenerated online TTS can change upstream, so compare hashes before calling it an exact rerun.
2. Run `python scripts/benchmark_local_asr.py --root /bench --models small large-v3-turbo` in an isolated container using the app’s locked faster-whisper dependencies, `/bench` bound to the fixture directory and `/models` to a model cache. Preserve the repository layout or include `backend/transcript_quality.py` beside `scripts`. Turbo is pinned to `0a363e9161cbc7ed1431c9597a8ceaf0c4f78fcf`. Use six CPU threads, int8, beam 3, temperature 0, VAD, no previous-text conditioning and no text prompt. Existing complete files are skipped; move them aside to request a fresh inference run. `--recheck-only` applies the current guard to stored segment outputs without inference.
3. For Qwen use a separate research environment: CPU PyTorch, `qwen-asr==0.0.6`, `transformers==4.57.6`, `accelerate==1.12.0`, `soundfile`, `librosa`, `nagisa==0.2.11` and `soynlp==0.0.493`. The tested environment used `torch==2.15.0+cpu`. Follow the official CPU PyTorch package index for installation. Run `benchmark_qwen_asr.py` with the fixture folder mounted at `/bench` and a model cache at `/models`. It uses the same SHA-checked Silero VAD speech regions, six threads, float32, max 256 generated tokens and Qwen revision `5eb144179a02acc5e5ba31e748d22b0cf3e303b0`. This is not a new production dependency.
4. Copy `scripts/browser_asr_comparison.html` into the fixture folder. Serve that folder on loopback with `python -m http.server 7872 --bind 127.0.0.1 --directory test-results/asr-comparison`. Open the HTML in supported desktop Chrome, read the audio-to-provider notice, and run the fixed set. The harness supplies actual audio through a MediaStreamTrack rather than speaking or inventing transcripts. Save its JSON output as `results-chrome-web-speech.json` in the fixture folder. It does not ask for a hardware microphone. Internet and an available Chrome recognition service are required; browser services can change.
5. On Node 22.18+ or 24 run `node scripts/score_asr_comparison.ts`. Inspect every failed case and the raw files, not just the aggregate table. No provider or model gets the reference answers during inference.

Official model/API references: [OpenAI Turbo](https://huggingface.co/openai/whisper-large-v3-turbo), [tested CTranslate2 conversion](https://huggingface.co/dropbox-dash/faster-whisper-large-v3-turbo), [Qwen model](https://huggingface.co/Qwen/Qwen3-ASR-0.6B), [browser supplied-track API](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition/start), [server-based browser recognition caveat](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition).

Human audio/reference attribution: **Google FLEURS**, Conneau et al., [dataset card](https://huggingface.co/datasets/google/fleurs), **CC-BY 4.0**. Hindi test data at revision `86d16aee3bf3cff25a23a354882b8e36a721f9b1`, original TSV and WAV filenames recorded in the fixture manifest. The subset is unmodified audio; CER references are normalised only for scoring. This comparison and its limitations are HaqBol’s analysis, not an endorsement by Google or the model publishers.
